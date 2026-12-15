import { beforeEach, describe, expect, it } from "vitest";
import { handleMcpHttp, type ToolDefinition } from "../../src/lib/mcp/protocol";
import {
  buildTools,
  type Backend,
  type PlanRow,
  type ShortRow,
  type StoredFile,
} from "../../src/lib/mcp/tools";

// ---------------------------------------------------------------------------
// In-memory fake of Supabase (storage + tables)
// ---------------------------------------------------------------------------
function fakeBackend() {
  const files = new Map<string, StoredFile[]>();
  const shorts = new Map<string, ShortRow>();
  const plan = new Map<number, PlanRow>();
  const base = "https://ref.supabase.co/storage/v1/object/public/shorts";

  const backend: Backend = {
    async createSignedUpload(path) {
      return { signedUrl: `https://ref.supabase.co/storage/v1/object/upload/sign/shorts/${path}?token=T`, path };
    },
    async listFolder(folder) {
      return files.get(folder) ?? [];
    },
    publicUrl: (path) => `${base}/${path}`,
    async getShortBySlug(slug) {
      return shorts.get(slug) ?? null;
    },
    async getPublishedShortForDay(day) {
      return [...shorts.values()].find((s) => s.day_number === day && s.status === "published") ?? null;
    },
    async getShortsForDay(day) {
      return [...shorts.values()].filter((s) => s.day_number === day);
    },
    async upsertShort(row) {
      const saved = { ...shorts.get(row.slug), ...row, id: shorts.get(row.slug)?.id ?? `id-${row.slug}` };
      shorts.set(row.slug, saved);
      return saved;
    },
    async updateShort(slug, patch) {
      const cur = shorts.get(slug);
      if (!cur) return null;
      const next = { ...cur, ...patch };
      shorts.set(slug, next);
      return next;
    },
    async listShorts(limit) {
      return [...shorts.values()].slice(0, limit);
    },
    async getPlanDay(day) {
      return plan.get(day) ?? null;
    },
    async getPlanByDate(date) {
      return [...plan.values()].find((p) => p.publish_date === date) ?? null;
    },
    async listPlan() {
      return [...plan.values()];
    },
    async upsertPlan(rows) {
      for (const r of rows) plan.set(r.day_number, r);
      return rows;
    },
  };
  const upload = (folder: string) =>
    files.set(folder, [
      { name: "video.mp4", size: 25_000_000, mimetype: "video/mp4" },
      { name: "thumbnail.png", size: 900_000, mimetype: "image/png" },
    ]);
  return { backend, files, shorts, plan, upload };
}

// ---------------------------------------------------------------------------
// Helpers: talk to the server like an MCP client would
// ---------------------------------------------------------------------------
const INFO = { name: "custom_youtube_mcp", version: "1.0.0" };

async function rpc(tools: ToolDefinition[], body: unknown, method = "POST") {
  const res = await handleMcpHttp(
    new Request("https://x/api/mcp", {
      method,
      headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
      body: method === "POST" ? JSON.stringify(body) : undefined,
    }),
    tools,
    INFO,
  );
  const text = await res.text();
  const isJson = res.headers.get("content-type")?.includes("application/json");
  return { status: res.status, json: text && isJson ? JSON.parse(text) : null };
}

async function call(tools: ToolDefinition[], name: string, args: Record<string, unknown>) {
  const { json } = await rpc(tools, { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } });
  const result = json.result;
  const text: string = result.content[0].text;
  return { isError: result.isError === true, text, data: result.isError ? null : JSON.parse(text) };
}

const SHORT = {
  day_number: 1,
  publish_date: "2026-12-16",
  slug: "plan-mode",
  title: "Plan mode in Claude Code",
  description: "Plan before you edit.",
  template: "flow",
  script: "Line one.\nLine two.",
  source_url: "https://code.claude.com/docs/en/overview",
  duration_s: 88.44,
  accuracy: { word_accuracy: 0.99 },
};

// ---------------------------------------------------------------------------
describe("MCP protocol", () => {
  const tools = buildTools(fakeBackend().backend);

  it("negotiates the protocol version", async () => {
    const ok = await rpc(tools, {
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } },
    });
    expect(ok.json.result.protocolVersion).toBe("2025-06-18");
    expect(ok.json.result.capabilities.tools).toBeDefined();
    expect(ok.json.result.serverInfo.name).toBe("custom_youtube_mcp");

    const future = await rpc(tools, { jsonrpc: "2.0", id: 2, method: "initialize", params: { protocolVersion: "2099-01-01" } });
    expect(future.json.result.protocolVersion).toBe("2025-11-25");
  });

  it("accepts notifications with 202 and rejects GET with 405", async () => {
    expect((await rpc(tools, { jsonrpc: "2.0", method: "notifications/initialized" })).status).toBe(202);
    expect((await rpc(tools, null, "GET")).status).toBe(405);
  });

  it("lists the tools without exposing handlers", async () => {
    const { json } = await rpc(tools, { jsonrpc: "2.0", id: 3, method: "tools/list" });
    const names = json.result.tools.map((t: { name: string }) => t.name);
    expect(names).toEqual([
      "get_day_plan",
      "save_day_plan",
      "create_upload_urls",
      "publish_short",
      "set_short_status",
      "set_youtube",
      "list_shorts",
    ]);
    expect(json.result.tools.every((t: Record<string, unknown>) => !("handler" in t) && t.inputSchema)).toBe(true);
  });

  it("returns JSON-RPC errors for unknown methods and tools", async () => {
    expect((await rpc(tools, { jsonrpc: "2.0", id: 4, method: "nope" })).json.error.code).toBe(-32601);
    const unknownTool = await rpc(tools, { jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "x" } });
    expect(unknownTool.json.error.code).toBe(-32602);
    expect((await rpc(tools, { jsonrpc: "2.0", id: 6, method: "ping" })).json.result).toEqual({});
  });
});

describe("publishing flow", () => {
  let fb: ReturnType<typeof fakeBackend>;
  let tools: ToolDefinition[];
  beforeEach(() => {
    fb = fakeBackend();
    tools = buildTools(fb.backend, {
      siteUrl: "https://site.example",
      now: () => new Date("2026-12-16T03:00:00Z"),
    });
  });

  it("returns upload links and curl commands", async () => {
    const r = await call(tools, "create_upload_urls", { publish_date: "2026-12-16", slug: "plan-mode" });
    expect(r.isError).toBe(false);
    expect(r.data.folder).toBe("2026-12-16-plan-mode");
    expect(r.data.video.path).toBe("2026-12-16-plan-mode/video.mp4");
    expect(r.data.commands[0]).toContain('-H "Content-Type: video/mp4"');
    expect(r.data.commands[0]).toContain('--upload-file "video.mp4"');
    expect(r.data.commands[1]).toContain('-H "Content-Type: image/png"');
    expect(r.data.commands[0]).not.toContain("--fail-with-body");
  });

  it("puts the real local file names into the commands, and rejects unsafe paths", async () => {
    const r = await call(tools, "create_upload_urls", {
      publish_date: "2026-12-15",
      slug: "agentic-loop",
      video_file: "D:/my shorts/agentic_loop.mp4",
      thumbnail_file: "agentic_loop_thumbnail_FINAL.png",
    });
    // Stored names never change; only the local side does.
    expect(r.data.video.path).toBe("2026-12-15-agentic-loop/video.mp4");
    expect(r.data.commands[0]).toContain('--upload-file "D:/my shorts/agentic_loop.mp4"');
    expect(r.data.commands[1]).toContain('--upload-file "agentic_loop_thumbnail_FINAL.png"');

    const bad = await call(tools, "create_upload_urls", {
      publish_date: "2026-12-15",
      slug: "agentic-loop",
      video_file: 'x.mp4" && rm -rf / "',
    });
    expect(bad.isError).toBe(true);
  });

  it("still reports success when only the plan update fails", async () => {
    fb.upload("2026-12-16-plan-mode");
    fb.backend.upsertPlan = async () => {
      throw new Error("duplicate key value violates unique constraint");
    };
    const r = await call(tools, "publish_short", SHORT);
    expect(r.isError).toBe(false);
    expect(r.data.ok).toBe(true);
    expect(r.data.warning).toContain("marking day 1 as done");
    expect(fb.shorts.get("plan-mode")!.status).toBe("published");
  });

  it("explains unexpected failures and says they are safe to retry", async () => {
    fb.backend.listShorts = async () => {
      throw new Error("fetch failed");
    };
    const r = await call(tools, "list_shorts", {});
    expect(r.isError).toBe(true);
    expect(r.text).toContain("fetch failed");
    expect(r.text).toContain("safe to retry");
  });

  it("refuses to publish before the files are uploaded", async () => {
    const r = await call(tools, "publish_short", SHORT);
    expect(r.isError).toBe(true);
    expect(r.text).toContain("video.mp4 is missing");
  });

  it("publishes, marks the plan day done, and updates on a second call", async () => {
    fb.upload("2026-12-16-plan-mode");
    const r = await call(tools, "publish_short", SHORT);
    expect(r.isError).toBe(false);
    expect(r.data.action).toBe("created");
    expect(r.data.page_url).toBe("https://site.example/shorts/plan-mode");
    expect(r.data.video_url).toBe("https://ref.supabase.co/storage/v1/object/public/shorts/2026-12-16-plan-mode/video.mp4");
    const row = fb.shorts.get("plan-mode")!;
    expect(row.status).toBe("published");
    expect(row.duration_s).toBe(88.4);
    expect(row.published_at).toBe("2026-12-16T03:00:00.000Z");
    expect(fb.plan.get(1)?.status).toBe("done");

    const again = await call(tools, "publish_short", { ...SHORT, title: "New title" });
    expect(again.data.action).toBe("updated");
    expect(fb.shorts.get("plan-mode")!.published_at).toBe("2026-12-16T03:00:00.000Z");
  });

  it("stores needs_review Shorts hidden and leaves the plan alone", async () => {
    fb.upload("2026-12-16-plan-mode");
    const r = await call(tools, "publish_short", { ...SHORT, status: "needs_review" });
    expect(r.data.visible_on_website).toBe(false);
    expect(fb.shorts.get("plan-mode")!.published_at).toBeNull();
    expect(fb.plan.get(1)).toBeUndefined();
  });

  it("protects one published Short per day unless replace_existing is set", async () => {
    fb.upload("2026-12-16-plan-mode");
    fb.upload("2026-12-16-plan-mode-v2");
    await call(tools, "publish_short", SHORT);
    const clash = await call(tools, "publish_short", { ...SHORT, slug: "plan-mode-v2" });
    expect(clash.isError).toBe(true);
    expect(clash.text).toContain("already has a published Short");

    const replaced = await call(tools, "publish_short", { ...SHORT, slug: "plan-mode-v2", replace_existing: true });
    expect(replaced.isError).toBe(false);
    expect(fb.shorts.get("plan-mode")!.status).toBe("needs_review");
    expect(fb.shorts.get("plan-mode-v2")!.status).toBe("published");
  });

  it("validates input like the database does", async () => {
    fb.upload("2026-12-16-Plan_Mode");
    expect((await call(tools, "publish_short", { ...SHORT, slug: "Plan_Mode" })).text).toContain('"slug"');
    expect((await call(tools, "publish_short", { ...SHORT, template: "vlog" })).text).toContain("must be one of");
    expect((await call(tools, "publish_short", { ...SHORT, day_number: 31 })).text).toContain("0 to 30");
    expect((await call(tools, "publish_short", { ...SHORT, source_url: "http://x" })).text).toContain("https://");
  });

  it("links YouTube (accepting a full URL) and hides/shows Shorts", async () => {
    fb.upload("2026-12-16-plan-mode");
    await call(tools, "publish_short", SHORT);

    const yt = await call(tools, "set_youtube", {
      slug: "plan-mode",
      youtube_video_id: "https://youtube.com/shorts/abcDEF12345?feature=share",
      youtube_status: "public",
    });
    expect(yt.data.website_player).toBe("youtube embed");
    expect(fb.shorts.get("plan-mode")!.youtube_video_id).toBe("abcDEF12345");

    const missingId = await call(tools, "set_youtube", { slug: "plan-mode", youtube_video_id: null, youtube_status: "public" });
    expect(missingId.isError).toBe(true);

    await call(tools, "set_short_status", { slug: "plan-mode", status: "needs_review" });
    expect(fb.shorts.get("plan-mode")!.status).toBe("needs_review");
    expect((await call(tools, "set_short_status", { slug: "nope", status: "published" })).isError).toBe(true);
  });

  it("gives today's plan by default and saves topics", async () => {
    await call(tools, "save_day_plan", {
      days: [
        { day_number: 1, topic: "Plan mode", template: "flow" },
        { day_number: 2, topic: "CLAUDE.md", template: "checklist" },
      ],
    });
    expect(fb.plan.get(2)?.publish_date).toBe("2026-12-17");

    const today = await call(tools, "get_day_plan", {}); // now = 16 Dec 2026 IST
    expect(today.data.day_number).toBe(1);
    expect(today.data.topic).toBe("Plan mode");
    expect(today.data.existing_shorts).toEqual([]);

    const day2 = await call(tools, "get_day_plan", { day_number: 2 });
    expect(day2.data.template).toBe("checklist");
  });
});
