import "server-only";
import { cache } from "react";
import { connection } from "next/server";
import { getSupabaseConfig } from "./env";
import { getSupabase } from "./supabase";
import { SAMPLE_PLAN, SAMPLE_SHORTS } from "./sample-data";
import { buildSchedule } from "./schedule";
import { PLAN_COLUMNS, SHORT_COLUMNS, type PlanDay, type Short } from "./types";

/*
 * All reads happen per request (no caching), so a Short published by the
 * automation shows up on the next page load, without a redeploy.
 * Every query filters status = 'published' even though row-level security
 * already does, as a second safety net.
 */

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

async function db() {
  await connection(); // render at request time, never at build time
  const config = getSupabaseConfig();
  return config ? getSupabase(config) : null;
}

function normalizeShort(row: Record<string, unknown>): Short {
  const r = row as unknown as Short;
  return {
    ...r,
    description: r.description ?? "",
    script: r.script ?? "",
    duration_s: r.duration_s == null ? null : Number(r.duration_s),
  };
}

function fail(what: string, error: { message: string; code?: string }): never {
  console.error(`[supabase] ${what} failed:`, error.code ?? "", error.message);
  throw new Error(`Could not load ${what}.`);
}

/** Latest published Shorts, newest first. */
export async function getLatestShorts(limit = 7): Promise<Short[]> {
  const sb = await db();
  if (!sb) return SAMPLE_SHORTS.slice(0, limit);

  const { data, error } = await sb
    .from("shorts")
    .select(SHORT_COLUMNS)
    .eq("status", "published")
    .order("publish_date", { ascending: false })
    .order("day_number", { ascending: false })
    .limit(limit);
  if (error) fail("latest shorts", error);
  return (data ?? []).map((r) => normalizeShort(r as Record<string, unknown>));
}

/** One published Short by slug (deduplicated between generateMetadata and the page). */
export const getShortBySlug = cache(async (slug: string): Promise<Short | null> => {
  if (!SLUG_RE.test(slug) || slug.length > 120) return null;
  const sb = await db();
  if (!sb) return SAMPLE_SHORTS.find((s) => s.slug === slug) ?? null;

  const { data, error } = await sb
    .from("shorts")
    .select(SHORT_COLUMNS)
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  if (error) fail("short", error);
  return data ? normalizeShort(data as Record<string, unknown>) : null;
});

export type NeighbourShort = Pick<Short, "slug" | "title" | "day_number" | "publish_date">;

/** Previous and next published day around `dayNumber`. */
export async function getNeighbours(
  dayNumber: number,
): Promise<{ prev: NeighbourShort | null; next: NeighbourShort | null }> {
  const sb = await db();
  if (!sb) {
    const byDay = [...SAMPLE_SHORTS].sort((a, b) => a.day_number - b.day_number);
    return {
      prev: byDay.filter((s) => s.day_number < dayNumber).at(-1) ?? null,
      next: byDay.find((s) => s.day_number > dayNumber) ?? null,
    };
  }

  const cols = "slug, title, day_number, publish_date";
  const [prev, next] = await Promise.all([
    sb
      .from("shorts")
      .select(cols)
      .eq("status", "published")
      .lt("day_number", dayNumber)
      .order("day_number", { ascending: false })
      .limit(1)
      .maybeSingle(),
    sb
      .from("shorts")
      .select(cols)
      .eq("status", "published")
      .gt("day_number", dayNumber)
      .order("day_number", { ascending: true })
      .limit(1)
      .maybeSingle(),
  ]);
  if (prev.error) fail("previous short", prev.error);
  if (next.error) fail("next short", next.error);
  return {
    prev: (prev.data as NeighbourShort | null) ?? null,
    next: (next.data as NeighbourShort | null) ?? null,
  };
}

/** Day 1…30 grid: published Shorts merged with the (date-only) plan. */
export async function getSchedule() {
  const sb = await db();
  if (!sb) return buildSchedule(SAMPLE_PLAN, SAMPLE_SHORTS);

  const [shorts, plan] = await Promise.all([
    sb
      .from("shorts")
      .select(SHORT_COLUMNS)
      .eq("status", "published")
      .order("publish_date", { ascending: false })
      .order("day_number", { ascending: false })
      .limit(100),
    sb.from("content_plan").select(PLAN_COLUMNS).order("day_number", { ascending: true }),
  ]);
  if (shorts.error) fail("shorts", shorts.error);
  if (plan.error) fail("schedule", plan.error);

  return buildSchedule(
    (plan.data ?? []) as PlanDay[],
    (shorts.data ?? []).map((r) => normalizeShort(r as Record<string, unknown>)),
  );
}

/** Slugs and dates for the sitemap. */
export async function getSitemapShorts(): Promise<
  Pick<Short, "slug" | "updated_at" | "publish_date">[]
> {
  const sb = await db();
  if (!sb) return SAMPLE_SHORTS;

  const { data, error } = await sb
    .from("shorts")
    .select("slug, updated_at, publish_date")
    .eq("status", "published")
    .order("day_number", { ascending: true })
    .limit(500);
  if (error) fail("sitemap", error);
  return (data ?? []) as Pick<Short, "slug" | "updated_at" | "publish_date">[];
}

/** Cheap connectivity check for /api/health?deep=1. */
export async function pingDatabase(): Promise<{ ok: boolean; mode: "supabase" | "sample" }> {
  const sb = await db();
  if (!sb) return { ok: true, mode: "sample" };
  const { error } = await sb.from("shorts").select("id").eq("status", "published").limit(1);
  if (error) console.error("[supabase] health check failed:", error.code ?? "", error.message);
  return { ok: !error, mode: "supabase" };
}
