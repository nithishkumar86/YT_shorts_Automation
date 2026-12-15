import type { PlanDay, Short } from "./types";
import { addDays } from "./format";
import { SERIES_START_DATE } from "./series";

/**
 * Development-only preview data, used when Supabase is not configured.
 * Never used in production (see getSupabaseConfig).
 */
function sample(
  day: number,
  slug: string,
  title: string,
  template: string,
  duration: number,
): Short {
  const date = day === 0 ? addDays(SERIES_START_DATE, -1) : addDays(SERIES_START_DATE, day - 1);
  return {
    id: `sample-${day}`,
    day_number: day,
    publish_date: date,
    slug,
    title,
    description: `Sample description for "${title}". The real text comes from Supabase.`,
    template,
    script:
      "This is sample script text.\nThe real spoken lines of each Short appear here once Supabase is connected.",
    source_url: "https://code.claude.com/docs/en/overview",
    video_url: "",
    thumbnail_url: `/sample/thumb-${(day % 3) + 1}.svg`,
    duration_s: duration,
    youtube_video_id: null,
    youtube_status: "none",
    status: "published",
    published_at: `${date}T03:30:00Z`,
    updated_at: `${date}T03:30:00Z`,
  };
}

// Newest first, like the real query.
export const SAMPLE_SHORTS: Short[] = [
  sample(3, "sample-slash-commands", "Slash commands you'll use daily", "keycaps", 74),
  sample(2, "sample-claude-md", "What goes in CLAUDE.md", "checklist", 91.2),
  sample(1, "sample-plan-mode", "Plan mode in Claude Code", "flow", 88.4),
  sample(0, "sample-agentic-loop", "The agentic loop in Claude Code", "spotlight", 60),
];

export const SAMPLE_PLAN: PlanDay[] = Array.from({ length: 30 }, (_, i) => ({
  day_number: i + 1,
  publish_date: addDays(SERIES_START_DATE, i),
  status: i < 3 ? "done" : "pending",
}));
