import { describe, expect, it } from "vitest";
import {
  addDays,
  formatDayDate,
  formatDuration,
  formatLongDate,
  toIsoDuration,
  todayIST,
} from "../src/lib/format";
import { pickPlayer, youtubeEmbedUrl, youtubeWatchUrl } from "../src/lib/player";
import { buildSchedule } from "../src/lib/schedule";
import { templateInfo } from "../src/lib/templates";
import { thumbnailDayLabel, thumbnailFileName } from "../src/lib/thumbnails";
import type { PlanDay, Short } from "../src/lib/types";

function short(day: number, overrides: Partial<Short> = {}): Short {
  return {
    id: `id-${day}`,
    day_number: day,
    publish_date: addDays("2026-12-16", day - 1),
    slug: `day-${day}`,
    title: `Day ${day}`,
    description: "",
    template: "flow",
    script: "",
    source_url: null,
    video_url: `https://x.supabase.co/storage/v1/object/public/shorts/d${day}/video.mp4`,
    thumbnail_url: `https://x.supabase.co/storage/v1/object/public/shorts/d${day}/thumbnail.png`,
    duration_s: 60,
    youtube_video_id: null,
    youtube_status: "none",
    status: "published",
    published_at: null,
    updated_at: "2026-12-16T03:30:00Z",
    ...overrides,
  };
}

describe("format", () => {
  it("formats durations", () => {
    expect(formatDuration(88.4)).toBe("1:28");
    expect(formatDuration(60)).toBe("1:00");
    expect(formatDuration(9.6)).toBe("0:10");
    expect(formatDuration(null)).toBeNull();
    expect(formatDuration(0)).toBeNull();
  });

  it("formats ISO 8601 durations", () => {
    expect(toIsoDuration(88.4)).toBe("PT1M28S");
    expect(toIsoDuration(60)).toBe("PT1M");
    expect(toIsoDuration(45)).toBe("PT45S");
    expect(toIsoDuration(null)).toBeUndefined();
  });

  it("formats plain dates without timezone drift", () => {
    expect(formatDayDate("2026-12-16")).toBe("16 Dec");
    expect(formatDayDate("2027-01-01")).toBe("1 Jan");
    expect(formatLongDate("2026-12-16")).toBe("16 December 2026");
    expect(() => formatDayDate("16/12/2026")).toThrow();
  });

  it("adds days across month and year ends", () => {
    expect(addDays("2026-12-16", 29)).toBe("2027-01-14");
    expect(addDays("2026-12-16", -1)).toBe("2026-12-15");
  });

  it("computes today's date in IST", () => {
    // 20:00 UTC on 15 Dec is 01:30 on 16 Dec in India.
    expect(todayIST(new Date("2026-12-15T20:00:00Z"))).toBe("2026-12-16");
    expect(todayIST(new Date("2026-12-15T18:00:00Z"))).toBe("2026-12-15");
  });
});

describe("thumbnails", () => {
  it("labels Day 0 as Bonus", () => {
    expect(thumbnailDayLabel(0)).toBe("Bonus");
    expect(thumbnailDayLabel(1)).toBe("Day 1");
    expect(thumbnailDayLabel(30)).toBe("Day 30");
  });

  it("names the downloaded file after the day and slug", () => {
    expect(thumbnailFileName(1, "output-styles")).toBe("day-1-output-styles-thumbnail.png");
    expect(thumbnailFileName(0, "agentic-loop")).toBe("day-0-agentic-loop-thumbnail.png");
  });
});

describe("player", () => {
  it("uses the MP4 until YouTube is public", () => {
    expect(pickPlayer(short(1)).kind).toBe("mp4");
    expect(pickPlayer(short(1, { youtube_video_id: "abcDEF12345", youtube_status: "private" })).kind).toBe(
      "mp4",
    );
    expect(pickPlayer(short(1, { youtube_status: "public", youtube_video_id: null })).kind).toBe("mp4");
  });

  it("switches to YouTube once the video id is set and public", () => {
    const choice = pickPlayer(short(1, { youtube_video_id: "abcDEF12345", youtube_status: "public" }));
    expect(choice).toEqual({ kind: "youtube", videoId: "abcDEF12345" });
    expect(youtubeWatchUrl(short(1, { youtube_video_id: "abcDEF12345", youtube_status: "public" }))).toBe(
      "https://www.youtube.com/shorts/abcDEF12345",
    );
  });

  it("rejects malformed YouTube ids", () => {
    const choice = pickPlayer(short(1, { youtube_video_id: '"><script>', youtube_status: "public" }));
    expect(choice.kind).toBe("mp4");
  });

  it("builds the embed URL", () => {
    expect(youtubeEmbedUrl("abcDEF12345", true)).toBe(
      "https://www.youtube.com/embed/abcDEF12345?playsinline=1&rel=0&autoplay=1",
    );
  });
});

describe("schedule", () => {
  const plan: PlanDay[] = [
    { day_number: 1, publish_date: "2026-12-16", status: "done" },
    { day_number: 2, publish_date: "2026-12-17", status: "pending" },
  ];

  it("always returns days 1 to 30", () => {
    const { days } = buildSchedule(plan, []);
    expect(days).toHaveLength(30);
    expect(days[0]).toEqual({ kind: "upcoming", day: 1, date: "2026-12-16" });
    // Day 30 falls back to the series start date when the plan has no row.
    expect(days[29]).toEqual({ kind: "upcoming", day: 30, date: "2027-01-14" });
  });

  it("puts published Shorts on their day and keeps Day 0 apart", () => {
    const { days, pilot } = buildSchedule(plan, [short(2), short(0, { slug: "agentic-loop" })]);
    expect(days[1].kind).toBe("published");
    expect(days[0].kind).toBe("upcoming");
    expect(pilot?.slug).toBe("agentic-loop");
  });
});

describe("templates", () => {
  it("maps template keys to labels", () => {
    expect(templateInfo("myth_fact").label).toBe("Myth vs Fact");
    expect(templateInfo("split").label).toBe("Old vs New");
    expect(templateInfo("keycaps").label).toBe("Shortcuts");
    expect(templateInfo("something_new").label).toBe("Something new");
  });
});
