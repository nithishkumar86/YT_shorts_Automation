import { SERIES_DAYS } from "./series";

/** "Day 7", or "Pilot" for the Day 0 test Short. */
export function dayLabel(day: number): string {
  return day === 0 ? "Pilot" : `Day ${day}`;
}

/** "Day 7 of 30", or "Pilot episode". */
export function dayOfSeries(day: number): string {
  return day === 0 ? "Pilot episode" : `Day ${day} of ${SERIES_DAYS}`;
}
