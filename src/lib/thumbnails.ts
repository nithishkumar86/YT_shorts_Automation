/** Helpers for the Thumbnails tab (/thumbnails). */

/** "Day 7", or "Bonus" for Day 0. */
export function thumbnailDayLabel(day: number): string {
  return day === 0 ? "Bonus" : `Day ${day}`;
}

/** Name of the downloaded file: "day-1-output-styles-thumbnail.png". */
export function thumbnailFileName(day: number, slug: string): string {
  return `day-${day}-${slug}-thumbnail.png`;
}
