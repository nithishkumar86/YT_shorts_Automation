export const TEMPLATES = [
  "flow",
  "quiz",
  "myth_fact",
  "split",
  "checklist",
  "keycaps",
  "spotlight",
] as const;

export type Template = (typeof TEMPLATES)[number];

export type YoutubeStatus = "none" | "private" | "public";

/** A published Short, exactly the columns the publishable key may read. */
export interface Short {
  id: string;
  day_number: number;
  publish_date: string; // "YYYY-MM-DD" (IST calendar date)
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
  youtube_status: YoutubeStatus;
  status: "published" | "needs_review";
  published_at: string | null;
  updated_at: string;
}

/** The only content_plan columns the publishable key may read. */
export interface PlanDay {
  day_number: number;
  publish_date: string;
  status: "pending" | "in_progress" | "done" | "failed";
}

export type ScheduleEntry =
  | { kind: "published"; day: number; date: string; short: Short }
  | { kind: "upcoming"; day: number; date: string };

/** Column list used in every `shorts` query (never `*`: see the SQL grants). */
export const SHORT_COLUMNS =
  "id, day_number, publish_date, slug, title, description, template, script, source_url, video_url, thumbnail_url, duration_s, youtube_video_id, youtube_status, status, published_at, updated_at";

export const PLAN_COLUMNS = "day_number, publish_date, status";
