// The custom_youtube_mcp tools. Pure logic: all storage and database access
// goes through the Backend interface (Supabase in production, an in-memory
// fake in the tests).

import { textResult, ToolError, type ToolDefinition } from "./protocol";

// ---------------------------------------------------------------------------
// Types shared with the database (see supabase/migrations/0001_init.sql)
// ---------------------------------------------------------------------------

export const TEMPLATES = ["flow", "quiz", "myth_fact", "split", "checklist", "keycaps", "spotlight"] as const;
export const SHORT_STATUSES = ["published", "needs_review"] as const;
export const YOUTUBE_STATUSES = ["none", "private", "public"] as const;
export const PLAN_STATUSES = ["pending", "in_progress", "done", "failed"] as const;

export const BUCKET = "shorts";
export const VIDEO_FILE = "video.mp4";
export const THUMB_FILE = "thumbnail.png";
export const MAX_FILE_BYTES = 50 * 1024 * 1024; // Supabase Free plan per-file limit
export const SERIES_START_DATE = "2026-12-16"; // Day 1

export interface ShortRow {
  id?: string;
  day_number: number;
  publish_date: string;
  slug: string;
  title: string;
  description: string;
  template: string;
  script: string;
  source_url: string | null;
  video_url: string;
  thumbnail_url: string;
  duration_s: number | null;
  youtube_video_id: string | null;
  youtube_status: string;
  status: string;
  accuracy: Record<string, unknown>;
  published_at: string | null;
  updated_at?: string;
}

export interface PlanRow {
  day_number: number;
  publish_date: string;
  topic: string | null;
  template: string | null;
  status: string;
}

export interface StoredFile {
  name: string;
  size: number | null;
  mimetype: string | null;
}

export interface Backend {
  createSignedUpload(path: string): Promise<{ signedUrl: string; path: string }>;
  listFolder(folder: string): Promise<StoredFile[]>;
  publicUrl(path: string): string;
  getShortBySlug(slug: string): Promise<ShortRow | null>;
  getPublishedShortForDay(day: number): Promise<ShortRow | null>;
  getShortsForDay(day: number): Promise<ShortRow[]>;
  upsertShort(row: ShortRow): Promise<ShortRow>;
  updateShort(slug: string, patch: Partial<ShortRow>): Promise<ShortRow | null>;
  listShorts(limit: number): Promise<ShortRow[]>;
  getPlanDay(day: number): Promise<PlanRow | null>;
  getPlanByDate(date: string): Promise<PlanRow | null>;
  listPlan(): Promise<PlanRow[]>;
  upsertPlan(rows: PlanRow[]): Promise<PlanRow[]>;
}

export interface ToolOptions {
  siteUrl?: string;
  now?: () => Date;
}

// ---------------------------------------------------------------------------
// Validation helpers (mirror the CHECK constraints in the SQL)
// ---------------------------------------------------------------------------

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{6,20}$/;

function str(args: Record<string, unknown>, key: string, opts: { required?: boolean; max?: number } = {}) {
  const v = args[key];
  if (v === undefined || v === null || v === "") {
    if (opts.required) throw new ToolError(`"${key}" is required.`);
    return undefined;
  }
  if (typeof v !== "string") throw new ToolError(`"${key}" must be a string.`);
  const s = v.trim();
  if (opts.max && s.length > opts.max) throw new ToolError(`"${key}" is too long (max ${opts.max} characters).`);
  return s;
}

function int(args: Record<string, unknown>, key: string, min: number, max: number, required = false) {
  const v = args[key];
  if (v === undefined || v === null) {
    if (required) throw new ToolError(`"${key}" is required.`);
    return undefined;
  }
  if (typeof v !== "number" || !Number.isInteger(v) || v < min || v > max) {
    throw new ToolError(`"${key}" must be a whole number from ${min} to ${max}.`);
  }
  return v;
}

function oneOf<T extends string>(args: Record<string, unknown>, key: string, allowed: readonly T[], required = false) {
  const v = str(args, key, { required });
  if (v === undefined) return undefined;
  if (!(allowed as readonly string[]).includes(v)) {
    throw new ToolError(`"${key}" must be one of: ${allowed.join(", ")}.`);
  }
  return v as T;
}

function slugArg(args: Record<string, unknown>) {
  const slug = str(args, "slug", { required: true, max: 120 })!;
  if (!SLUG_RE.test(slug)) {
    throw new ToolError(`"slug" must be lowercase letters/numbers joined by single hyphens, e.g. "plan-mode".`);
  }
  return slug;
}

function dateArg(args: Record<string, unknown>, key: string, required = false) {
  const d = str(args, key, { required });
  if (d === undefined) return undefined;
  if (!DATE_RE.test(d) || Number.isNaN(Date.parse(`${d}T00:00:00Z`))) {
    throw new ToolError(`"${key}" must be a date like 2026-12-16.`);
  }
  return d;
}

function httpsUrl(args: Record<string, unknown>, key: string) {
  const u = str(args, key, { max: 2000 });
  if (u === undefined) return undefined;
  try {
    if (new URL(u).protocol !== "https:") throw new Error();
  } catch {
    throw new ToolError(`"${key}" must be an https:// URL.`);
  }
  return u;
}

/** A local file path for the curl command (any OS). Quotes would break the command, so refuse them. */
function localPathArg(args: Record<string, unknown>, key: string) {
  const p = str(args, key, { max: 1000 });
  if (p === undefined) return undefined;
  if (/["\r\n`$]/.test(p)) throw new ToolError(`"${key}" must not contain quotes, $, backticks or line breaks.`);
  return p;
}

/** curl upload command that works in bash, zsh, PowerShell 7 and cmd (curl.exe). */
export function uploadCommand(file: string, contentType: string, signedUrl: string): string {
  return (
    `curl -sS -X PUT -H "Content-Type: ${contentType}" -H "x-upsert: true" ` +
    `--upload-file "${file}" -w "\\nHTTP %{http_code}\\n" "${signedUrl}"`
  );
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function todayIST(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function dayForDate(date: string): number {
  const diff = Math.round(
    (Date.parse(`${date}T00:00:00Z`) - Date.parse(`${SERIES_START_DATE}T00:00:00Z`)) / 86_400_000,
  );
  return diff + 1;
}

export function folderFor(publishDate: string, slug: string) {
  return `${publishDate}-${slug}`;
}

function shortSummary(s: ShortRow, siteUrl?: string) {
  return {
    day_number: s.day_number,
    publish_date: s.publish_date,
    slug: s.slug,
    title: s.title,
    status: s.status,
    youtube_status: s.youtube_status,
    youtube_video_id: s.youtube_video_id,
    page_url: siteUrl ? `${siteUrl}/shorts/${s.slug}` : null,
  };
}

// ---------------------------------------------------------------------------
// Tools
// ---------------------------------------------------------------------------

const TEMPLATE_SCHEMA = { type: "string", enum: [...TEMPLATES] };

export function buildTools(backend: Backend, opts: ToolOptions = {}): ToolDefinition[] {
  const siteUrl = opts.siteUrl?.replace(/\/+$/, "");
  const now = opts.now ?? (() => new Date());

  const getDayPlan: ToolDefinition = {
    name: "get_day_plan",
    title: "Get the plan for a day",
    description:
      "Look up what a day of the 30-day series is about (topic, template, date, status) and whether a Short " +
      "already exists for it. With no arguments it returns TODAY (India time). Call this first in the daily run.",
    inputSchema: {
      type: "object",
      properties: {
        day_number: { type: "integer", minimum: 0, maximum: 30, description: "Day of the series (0 = pilot)." },
        publish_date: { type: "string", format: "date", description: "Or look up by date, YYYY-MM-DD (IST)." },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
    handler: async (args) => {
      let day = int(args, "day_number", 0, 30);
      const date = dateArg(args, "publish_date");
      let plan: PlanRow | null = null;
      if (day === undefined) {
        const d = date ?? todayIST(now());
        plan = await backend.getPlanByDate(d);
        day = plan?.day_number ?? dayForDate(d);
        if (!plan && (day < 0 || day > 30)) {
          return textResult({ date: d, day_number: null, message: "This date is outside the 30-day series." });
        }
      } else {
        plan = await backend.getPlanDay(day);
      }
      const shorts = await backend.getShortsForDay(day);
      return textResult({
        day_number: day,
        publish_date: plan?.publish_date ?? (day >= 1 ? addDays(SERIES_START_DATE, day - 1) : null),
        topic: plan?.topic ?? null,
        template: plan?.template ?? null,
        plan_status: plan?.status ?? "not planned",
        existing_shorts: shorts.map((s) => shortSummary(s, siteUrl)),
      });
    },
  };

  const savePlan: ToolDefinition = {
    name: "save_day_plan",
    title: "Save topics for days",
    description:
      "Create or update rows of the 30-day plan (content_plan): topic, template and status per day. " +
      "Use it to store the 30 topics once, or to mark a day in_progress / failed during the daily run. " +
      "Topics are private: the website only ever shows dates.",
    inputSchema: {
      type: "object",
      properties: {
        days: {
          type: "array",
          minItems: 1,
          maxItems: 30,
          items: {
            type: "object",
            properties: {
              day_number: { type: "integer", minimum: 1, maximum: 30 },
              publish_date: { type: "string", format: "date", description: "Defaults to 2026-12-16 + (day-1)." },
              topic: { type: "string", maxLength: 300 },
              template: TEMPLATE_SCHEMA,
              status: { type: "string", enum: [...PLAN_STATUSES] },
            },
            required: ["day_number"],
            additionalProperties: false,
          },
        },
      },
      required: ["days"],
      additionalProperties: false,
    },
    handler: async (args) => {
      const days = args.days;
      if (!Array.isArray(days) || days.length === 0 || days.length > 30) {
        throw new ToolError('"days" must be a list of 1 to 30 items.');
      }
      const existing = new Map((await backend.listPlan()).map((p) => [p.day_number, p]));
      const rows: PlanRow[] = days.map((raw, i) => {
        if (!raw || typeof raw !== "object") throw new ToolError(`days[${i}] must be an object.`);
        const d = raw as Record<string, unknown>;
        const day = int(d, "day_number", 1, 30, true)!;
        const prev = existing.get(day);
        return {
          day_number: day,
          publish_date: dateArg(d, "publish_date") ?? prev?.publish_date ?? addDays(SERIES_START_DATE, day - 1),
          topic: str(d, "topic", { max: 300 }) ?? prev?.topic ?? null,
          template: oneOf(d, "template", TEMPLATES) ?? prev?.template ?? null,
          status: oneOf(d, "status", PLAN_STATUSES) ?? prev?.status ?? "pending",
        };
      });
      const saved = await backend.upsertPlan(rows);
      return textResult({ saved: saved.length, days: saved.map((r) => r.day_number) });
    },
  };

  const createUploadUrls: ToolDefinition = {
    name: "create_upload_urls",
    title: "Get upload links for a Short",
    description:
      "Step 1 of publishing. Returns two one-time upload links (valid 2 hours) for the Short's video (MP4) and " +
      "thumbnail (PNG) in Supabase Storage, plus the exact curl commands to run. Pass the local file paths so the " +
      "commands are ready to run as-is. Each file must be under 50 MB. Then call publish_short. Safe to call again " +
      "(e.g. if the links expired); re-uploading replaces the files.",
    inputSchema: {
      type: "object",
      properties: {
        publish_date: { type: "string", format: "date", description: "IST date of the Short, YYYY-MM-DD." },
        slug: { type: "string", pattern: SLUG_RE.source, description: 'URL name, e.g. "plan-mode".' },
        video_file: {
          type: "string",
          description: 'Local path of the MP4, e.g. "D:/shorts/day1/video.mp4". Default: video.mp4',
        },
        thumbnail_file: {
          type: "string",
          description: 'Local path of the PNG thumbnail. Default: thumbnail.png',
        },
      },
      required: ["publish_date", "slug"],
      additionalProperties: false,
    },
    handler: async (args) => {
      const date = dateArg(args, "publish_date", true)!;
      const slug = slugArg(args);
      const videoFile = localPathArg(args, "video_file") ?? VIDEO_FILE;
      const thumbFile = localPathArg(args, "thumbnail_file") ?? THUMB_FILE;
      const folder = folderFor(date, slug);
      const [video, thumb] = await Promise.all([
        backend.createSignedUpload(`${folder}/${VIDEO_FILE}`),
        backend.createSignedUpload(`${folder}/${THUMB_FILE}`),
      ]);
      return textResult({
        folder,
        expires_in: "2 hours",
        max_file_size_mb: 50,
        video: { path: video.path, upload_url: video.signedUrl, content_type: "video/mp4" },
        thumbnail: { path: thumb.path, upload_url: thumb.signedUrl, content_type: "image/png" },
        commands: [uploadCommand(videoFile, "video/mp4", video.signedUrl), uploadCommand(thumbFile, "image/png", thumb.signedUrl)],
        how_to_check:
          'Each command must print "HTTP 200" (the body contains "Key"). On Windows PowerShell 5 type curl.exe ' +
          "instead of curl.",
        next_step: `After both uploads print HTTP 200, call publish_short with publish_date "${date}" and slug "${slug}".`,
      });
    },
  };

  const publishShort: ToolDefinition = {
    name: "publish_short",
    title: "Publish a Short",
    description:
      "Step 2 of publishing. Checks that video.mp4 and thumbnail.png were uploaded (via create_upload_urls), then " +
      "saves the Short. status 'published' shows it on the website immediately; 'needs_review' stores it hidden. " +
      "Calling again with the same slug updates it. Marks the day 'done' in the plan when published.",
    inputSchema: {
      type: "object",
      properties: {
        day_number: { type: "integer", minimum: 0, maximum: 30 },
        publish_date: { type: "string", format: "date" },
        slug: { type: "string", pattern: SLUG_RE.source },
        title: { type: "string", maxLength: 150 },
        description: { type: "string", maxLength: 5000, description: "1–3 sentences; also used for YouTube." },
        template: TEMPLATE_SCHEMA,
        script: { type: "string", maxLength: 20000, description: "The spoken lines (shown on the page)." },
        source_url: { type: "string", format: "uri", description: "Official docs page the facts came from." },
        duration_s: { type: "number", exclusiveMinimum: 0, maximum: 600 },
        status: { type: "string", enum: [...SHORT_STATUSES], default: "published" },
        accuracy: { type: "object", description: "QA numbers (word accuracy, loudness, sync). Never shown publicly." },
        youtube_video_id: { type: "string" },
        youtube_status: { type: "string", enum: [...YOUTUBE_STATUSES] },
        replace_existing: {
          type: "boolean",
          default: false,
          description: "If another Short is already published for this day, hide it and publish this one instead.",
        },
      },
      required: ["day_number", "publish_date", "slug", "title", "description", "template", "script", "duration_s"],
      additionalProperties: false,
    },
    handler: async (args) => {
      const day = int(args, "day_number", 0, 30, true)!;
      const date = dateArg(args, "publish_date", true)!;
      const slug = slugArg(args);
      const title = str(args, "title", { required: true, max: 150 })!;
      const description = str(args, "description", { required: true, max: 5000 })!;
      const template = oneOf(args, "template", TEMPLATES, true)!;
      const script = str(args, "script", { required: true, max: 20000 })!;
      const sourceUrl = httpsUrl(args, "source_url") ?? null;
      const status = oneOf(args, "status", SHORT_STATUSES) ?? "published";
      const replaceExisting = args.replace_existing === true;

      const duration = args.duration_s;
      if (typeof duration !== "number" || !Number.isFinite(duration) || duration <= 0 || duration > 600) {
        throw new ToolError('"duration_s" must be the video length in seconds, e.g. 88.4.');
      }

      const accuracy = args.accuracy ?? {};
      if (typeof accuracy !== "object" || accuracy === null || Array.isArray(accuracy)) {
        throw new ToolError('"accuracy" must be an object.');
      }

      const ytId = str(args, "youtube_video_id");
      if (ytId && !YOUTUBE_ID_RE.test(ytId)) throw new ToolError('"youtube_video_id" does not look like a YouTube id.');
      let ytStatus = oneOf(args, "youtube_status", YOUTUBE_STATUSES);

      // 1. Both files must be in storage.
      const folder = folderFor(date, slug);
      const files = await backend.listFolder(folder);
      for (const [name, mime] of [
        [VIDEO_FILE, "video/mp4"],
        [THUMB_FILE, "image/png"],
      ] as const) {
        const f = files.find((x) => x.name === name);
        if (!f) {
          throw new ToolError(
            `${name} is missing in storage folder "${folder}". Call create_upload_urls and run its curl commands first.`,
          );
        }
        if (f.size !== null && f.size <= 0) throw new ToolError(`${name} in "${folder}" is empty. Upload it again.`);
        if (f.mimetype && f.mimetype !== mime) {
          throw new ToolError(`${name} was stored as ${f.mimetype}; upload it again with Content-Type ${mime}.`);
        }
      }

      // 2. One published Short per day.
      const existing = await backend.getShortBySlug(slug);
      if (status === "published") {
        const other = await backend.getPublishedShortForDay(day);
        if (other && other.slug !== slug) {
          if (!replaceExisting) {
            throw new ToolError(
              `Day ${day} already has a published Short ("${other.slug}"). Use a different day, or set ` +
                `replace_existing: true to hide "${other.slug}" and publish this one.`,
            );
          }
          await backend.updateShort(other.slug, { status: "needs_review" });
        }
      }

      // 3. Save (insert or update by slug).
      if (ytId && !ytStatus) {
        ytStatus = (existing && existing.youtube_status !== "none" ? existing.youtube_status : "private") as
          (typeof YOUTUBE_STATUSES)[number];
      }
      const row: ShortRow = {
        day_number: day,
        publish_date: date,
        slug,
        title,
        description,
        template,
        script,
        source_url: sourceUrl,
        video_url: backend.publicUrl(`${folder}/${VIDEO_FILE}`),
        thumbnail_url: backend.publicUrl(`${folder}/${THUMB_FILE}`),
        duration_s: Math.round(duration * 10) / 10,
        youtube_video_id: ytId ?? existing?.youtube_video_id ?? null,
        youtube_status: ytStatus ?? existing?.youtube_status ?? "none",
        status,
        accuracy: accuracy as Record<string, unknown>,
        published_at:
          existing?.published_at ?? (status === "published" ? now().toISOString() : null),
      };
      const saved = await backend.upsertShort(row);

      // 4. Keep the plan in step. Never fails the publish: the Short is already saved.
      let planWarning: string | undefined;
      if (status === "published" && day >= 1) {
        try {
          const plan = await backend.getPlanDay(day);
          await backend.upsertPlan([
            {
              day_number: day,
              publish_date: plan?.publish_date ?? date,
              topic: plan?.topic ?? title,
              template: plan?.template ?? template,
              status: "done",
            },
          ]);
        } catch (err) {
          planWarning = `The Short is published, but marking day ${day} as done in the plan failed: ${
            err instanceof Error ? err.message : String(err)
          }`;
        }
      }

      return textResult({
        ok: true,
        ...(planWarning ? { warning: planWarning } : {}),
        action: existing ? "updated" : "created",
        ...shortSummary(saved, siteUrl),
        video_url: saved.video_url,
        thumbnail_url: saved.thumbnail_url,
        visible_on_website: saved.status === "published",
      });
    },
  };

  const setStatus: ToolDefinition = {
    name: "set_short_status",
    title: "Show or hide a Short",
    description:
      "Show a Short on the website (status 'published') or hide it (status 'needs_review'). Nothing is deleted.",
    inputSchema: {
      type: "object",
      properties: {
        slug: { type: "string", pattern: SLUG_RE.source },
        status: { type: "string", enum: [...SHORT_STATUSES] },
      },
      required: ["slug", "status"],
      additionalProperties: false,
    },
    annotations: { idempotentHint: true },
    handler: async (args) => {
      const slug = slugArg(args);
      const status = oneOf(args, "status", SHORT_STATUSES, true)!;
      const current = await backend.getShortBySlug(slug);
      if (!current) throw new ToolError(`No Short with slug "${slug}".`);
      if (status === "published") {
        const other = await backend.getPublishedShortForDay(current.day_number);
        if (other && other.slug !== slug) {
          throw new ToolError(
            `Day ${current.day_number} already shows "${other.slug}". Hide it first with set_short_status.`,
          );
        }
      }
      const saved = await backend.updateShort(slug, {
        status,
        ...(status === "published" && !current.published_at ? { published_at: now().toISOString() } : {}),
      });
      return textResult({ ok: true, ...shortSummary(saved ?? current, siteUrl) });
    },
  };

  const setYoutube: ToolDefinition = {
    name: "set_youtube",
    title: "Link a Short to its YouTube video",
    description:
      "Save the YouTube video id of a Short and whether it is public. When youtube_status is 'public', the " +
      "website plays the YouTube embed instead of the MP4 from storage (saves Supabase bandwidth).",
    inputSchema: {
      type: "object",
      properties: {
        slug: { type: "string", pattern: SLUG_RE.source },
        youtube_video_id: {
          type: ["string", "null"],
          description: "The id from youtube.com/shorts/<id>; null to unlink.",
        },
        youtube_status: { type: "string", enum: [...YOUTUBE_STATUSES] },
      },
      required: ["slug", "youtube_status"],
      additionalProperties: false,
    },
    annotations: { idempotentHint: true },
    handler: async (args) => {
      const slug = slugArg(args);
      const ytStatus = oneOf(args, "youtube_status", YOUTUBE_STATUSES, true)!;
      const current = await backend.getShortBySlug(slug);
      if (!current) throw new ToolError(`No Short with slug "${slug}".`);
      let ytId: string | null = current.youtube_video_id;
      if (args.youtube_video_id === null) ytId = null;
      else if (args.youtube_video_id !== undefined) {
        const raw = str(args, "youtube_video_id");
        // Accept a full URL too: youtube.com/shorts/<id>, youtu.be/<id>, watch?v=<id>
        const m = raw?.match(/(?:shorts\/|youtu\.be\/|[?&]v=)([A-Za-z0-9_-]{6,20})/);
        ytId = m ? m[1] : raw ?? null;
        if (ytId && !YOUTUBE_ID_RE.test(ytId)) throw new ToolError('"youtube_video_id" does not look like a YouTube id.');
      }
      if (ytStatus !== "none" && !ytId) throw new ToolError(`Give a youtube_video_id when youtube_status is "${ytStatus}".`);
      const saved = await backend.updateShort(slug, { youtube_video_id: ytId, youtube_status: ytStatus });
      return textResult({
        ok: true,
        ...shortSummary(saved ?? current, siteUrl),
        website_player: ytStatus === "public" && ytId ? "youtube embed" : "mp4 from storage",
      });
    },
  };

  const listShorts: ToolDefinition = {
    name: "list_shorts",
    title: "List Shorts",
    description: "List saved Shorts, newest first, including hidden (needs_review) ones.",
    inputSchema: {
      type: "object",
      properties: { limit: { type: "integer", minimum: 1, maximum: 100, default: 40 } },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
    handler: async (args) => {
      const limit = int(args, "limit", 1, 100) ?? 40;
      const shorts = await backend.listShorts(limit);
      return textResult({ count: shorts.length, shorts: shorts.map((s) => shortSummary(s, siteUrl)) });
    },
  };

  return [getDayPlan, savePlan, createUploadUrls, publishShort, setStatus, setYoutube, listShorts];
}

export const SERVER_INSTRUCTIONS =
  "Stores the daily Claude Code Shorts for the '30 Days of Claude Code' website. Daily flow: " +
  "1) get_day_plan (today's topic); 2) make the video; 3) create_upload_urls, then run the two curl commands it " +
  "returns from the folder with video.mp4 and thumbnail.png; 4) publish_short with the metadata " +
  "(status 'needs_review' if any quality check failed). Use set_youtube after uploading to YouTube.";
