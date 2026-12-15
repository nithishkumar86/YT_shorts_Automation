import Link from "next/link";
import { dayLabel } from "@/lib/labels";
import type { NeighbourShort } from "@/lib/queries";

export function PrevNext({ prev, next }: { prev: NeighbourShort | null; next: NeighbourShort | null }) {
  if (!prev && !next) return null;
  return (
    <nav aria-label="Previous and next day" className="grid grid-cols-2 gap-3">
      {prev ? (
        <Link
          href={`/shorts/${prev.slug}`}
          rel="prev"
          className="group rounded-2xl border border-ink/10 bg-paper/70 p-4 transition-colors hover:border-ink/25"
        >
          <span className="text-xs font-bold uppercase tracking-wider text-ink-faint">
            ← {dayLabel(prev.day_number)}
          </span>
          <span className="mt-1 line-clamp-2 block font-heading text-sm font-bold group-hover:underline">
            {prev.title}
          </span>
        </Link>
      ) : (
        <span />
      )}
      {next ? (
        <Link
          href={`/shorts/${next.slug}`}
          rel="next"
          className="group rounded-2xl border border-ink/10 bg-paper/70 p-4 text-right transition-colors hover:border-ink/25"
        >
          <span className="text-xs font-bold uppercase tracking-wider text-ink-faint">
            {dayLabel(next.day_number)} →
          </span>
          <span className="mt-1 line-clamp-2 block font-heading text-sm font-bold group-hover:underline">
            {next.title}
          </span>
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
