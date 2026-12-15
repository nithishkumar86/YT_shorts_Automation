import { SERIES_DAYS } from "@/lib/series";

/** 30 small segments with the first `day` filled. */
export function DayProgress({ day }: { day: number }) {
  if (day < 1) return null;
  const filled = Math.min(day, SERIES_DAYS);
  return (
    <div
      role="img"
      aria-label={`Day ${filled} of ${SERIES_DAYS}`}
      className="flex w-full max-w-sm gap-[3px]"
    >
      {Array.from({ length: SERIES_DAYS }, (_, i) => (
        <span
          key={i}
          className={`h-1.5 flex-1 rounded-full ${
            i < filled - 1 ? "bg-ink/70" : i === filled - 1 ? "bg-clay" : "bg-ink/12"
          }`}
        />
      ))}
    </div>
  );
}
