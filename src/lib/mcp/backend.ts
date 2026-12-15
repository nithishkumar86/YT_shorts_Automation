import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { ToolError } from "./protocol";
import { BUCKET, type Backend, type PlanRow, type ShortRow, type StoredFile } from "./tools";

/*
 * Supabase implementation of the MCP Backend. Uses the SECRET key, so it can
 * write. Only the /api/mcp route imports this; pages keep using the
 * publishable key (src/lib/supabase.ts).
 */

const SHORT_COLUMNS =
  "id, day_number, publish_date, slug, title, description, template, script, source_url, video_url, " +
  "thumbnail_url, duration_s, youtube_video_id, youtube_status, status, accuracy, published_at, updated_at";
const PLAN_COLUMNS = "day_number, publish_date, topic, template, status";

type DbError = { message: string; code?: string; details?: string | null } | null;

function check(what: string, error: DbError): void {
  if (!error) return;
  if (error.code === "23505") {
    throw new ToolError(`${what}: that would create a duplicate (${error.details ?? error.message}).`);
  }
  if (error.code === "23514") {
    throw new ToolError(`${what}: a value is not allowed by the database (${error.message}).`);
  }
  throw new Error(`${what} failed: ${error.code ?? ""} ${error.message}`);
}

function normalize(row: unknown): ShortRow {
  const r = row as ShortRow;
  return { ...r, duration_s: r.duration_s == null ? null : Number(r.duration_s) };
}

export function createSupabaseBackend(url: string, secretKey: string): Backend {
  const sb: SupabaseClient = createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const storage = sb.storage.from(BUCKET);

  return {
    async createSignedUpload(path) {
      const { data, error } = await storage.createSignedUploadUrl(path, { upsert: true });
      if (error || !data) throw new Error(`Could not create upload link for ${path}: ${error?.message}`);
      return { signedUrl: data.signedUrl, path: data.path };
    },

    async listFolder(folder) {
      const { data, error } = await storage.list(folder, { limit: 100 });
      if (error) throw new Error(`Could not list ${folder}: ${error.message}`);
      return (data ?? []).map(
        (f): StoredFile => ({
          name: f.name,
          size: typeof f.metadata?.size === "number" ? f.metadata.size : null,
          mimetype: typeof f.metadata?.mimetype === "string" ? f.metadata.mimetype : null,
        }),
      );
    },

    publicUrl(path) {
      return storage.getPublicUrl(path).data.publicUrl;
    },

    async getShortBySlug(slug) {
      const { data, error } = await sb.from("shorts").select(SHORT_COLUMNS).eq("slug", slug).maybeSingle();
      check("Reading the Short", error);
      return data ? normalize(data) : null;
    },

    async getPublishedShortForDay(day) {
      const { data, error } = await sb
        .from("shorts")
        .select(SHORT_COLUMNS)
        .eq("day_number", day)
        .eq("status", "published")
        .maybeSingle();
      check("Reading the day", error);
      return data ? normalize(data) : null;
    },

    async getShortsForDay(day) {
      const { data, error } = await sb
        .from("shorts")
        .select(SHORT_COLUMNS)
        .eq("day_number", day)
        .order("updated_at", { ascending: false });
      check("Reading the day", error);
      return (data ?? []).map((r: unknown) => normalize(r));
    },

    async upsertShort(row) {
      const { data, error } = await sb
        .from("shorts")
        .upsert(row, { onConflict: "slug" })
        .select(SHORT_COLUMNS)
        .single();
      check("Saving the Short", error);
      return normalize(data);
    },

    async updateShort(slug, patch) {
      const { data, error } = await sb
        .from("shorts")
        .update(patch)
        .eq("slug", slug)
        .select(SHORT_COLUMNS)
        .maybeSingle();
      check("Updating the Short", error);
      return data ? normalize(data) : null;
    },

    async listShorts(limit) {
      const { data, error } = await sb
        .from("shorts")
        .select(SHORT_COLUMNS)
        .order("publish_date", { ascending: false })
        .order("day_number", { ascending: false })
        .limit(limit);
      check("Listing Shorts", error);
      return (data ?? []).map((r: unknown) => normalize(r));
    },

    async getPlanDay(day) {
      const { data, error } = await sb.from("content_plan").select(PLAN_COLUMNS).eq("day_number", day).maybeSingle();
      check("Reading the plan", error);
      return (data as PlanRow | null) ?? null;
    },

    async getPlanByDate(date) {
      const { data, error } = await sb
        .from("content_plan")
        .select(PLAN_COLUMNS)
        .eq("publish_date", date)
        .maybeSingle();
      check("Reading the plan", error);
      return (data as PlanRow | null) ?? null;
    },

    async listPlan() {
      const { data, error } = await sb.from("content_plan").select(PLAN_COLUMNS).order("day_number");
      check("Reading the plan", error);
      return (data ?? []) as PlanRow[];
    },

    async upsertPlan(rows) {
      const { data, error } = await sb
        .from("content_plan")
        .upsert(rows, { onConflict: "day_number" })
        .select(PLAN_COLUMNS);
      check("Saving the plan", error);
      return (data ?? []) as PlanRow[];
    },
  };
}
