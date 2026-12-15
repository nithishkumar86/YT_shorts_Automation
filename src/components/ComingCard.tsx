import { formatDayDate } from "@/lib/format";

/** Placeholder for a day that has no published Short yet. Shows the date only. */
export function ComingCard({ day, date, today }: { day: number; date: string; today: string }) {
  const when =
    date === today ? "Arrives today" : date < today ? "Coming soon" : `Coming ${formatDayDate(date)}`;
  return (
    <div aria-label={`Day ${day}: ${when}`}>
      <div className="grid aspect-[9/16] place-items-center rounded-2xl border-2 border-dashed border-ink/15 bg-paper/70 p-3 text-center">
        <div>
          <p aria-hidden="true" className="font-heading text-4xl font-extrabold text-ink/20">
            {day}
          </p>
          <p className="mt-1 text-sm font-semibold text-ink-soft">{when}</p>
        </div>
      </div>
      <p className="mt-2.5 text-[11px] font-bold uppercase tracking-wider text-ink-faint">
        Day {day} · {formatDayDate(date)}
      </p>
      <p className="mt-1 text-[15px] font-semibold leading-snug text-ink-faint">Topic revealed on the day</p>
    </div>
  );
}
