import { addDays } from "./format";
import { SERIES_DAYS, SERIES_START_DATE } from "./series";
import type { PlanDay, ScheduleEntry, Short } from "./types";

/**
 * Merge the plan (dates only) with the published Shorts into Day 1…30.
 * A published Short always wins; days without one become "upcoming".
 * Day 0 (the pilot) is returned separately so the grid stays 1…30.
 */
export function buildSchedule(
  plan: PlanDay[],
  shorts: Short[],
): { pilot: Short | null; days: ScheduleEntry[] } {
  const planByDay = new Map(plan.map((p) => [p.day_number, p]));
  const shortByDay = new Map<number, Short>();
  for (const s of shorts) {
    // Shorts arrive newest first; keep the first one seen per day.
    if (!shortByDay.has(s.day_number)) shortByDay.set(s.day_number, s);
  }

  const days: ScheduleEntry[] = [];
  for (let day = 1; day <= SERIES_DAYS; day++) {
    const short = shortByDay.get(day);
    if (short) {
      days.push({ kind: "published", day, date: short.publish_date, short });
    } else {
      const date = planByDay.get(day)?.publish_date ?? addDays(SERIES_START_DATE, day - 1);
      days.push({ kind: "upcoming", day, date });
    }
  }

  return { pilot: shortByDay.get(0) ?? null, days };
}
