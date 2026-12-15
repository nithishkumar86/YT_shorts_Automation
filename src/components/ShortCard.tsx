import Link from "next/link";
import { formatDayDate, formatDuration } from "@/lib/format";
import { dayLabel } from "@/lib/labels";
import type { Short } from "@/lib/types";
import { ShortThumb } from "./ShortThumb";
import { TemplateTag } from "./TemplateTag";

export const CARD_SIZES = "(min-width: 1280px) 180px, (min-width: 1024px) 200px, (min-width: 640px) 30vw, 46vw";

export function ShortCard({ short, headingLevel = "h3" }: { short: Short; headingLevel?: "h2" | "h3" }) {
  const Heading = headingLevel;
  const duration = formatDuration(short.duration_s);
  return (
    <Link href={`/shorts/${short.slug}`} className="group block rounded-2xl">
      <div className="relative aspect-[9/16] overflow-hidden rounded-2xl bg-ink shadow-[0_10px_30px_-12px_rgba(31,26,20,0.45)] ring-1 ring-ink/10 transition-transform duration-200 group-hover:-translate-y-0.5">
        <ShortThumb src={short.thumbnail_url} alt="" sizes={CARD_SIZES} />
        <TemplateTag template={short.template} className="absolute left-2 top-2" />
        {duration && (
          <span className="absolute bottom-2 right-2 rounded-md bg-black/75 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-white">
            {duration}
          </span>
        )}
      </div>
      <p className="mt-2.5 text-[11px] font-bold uppercase tracking-wider text-clay-dark">
        {dayLabel(short.day_number)} · {formatDayDate(short.publish_date)}
      </p>
      <Heading className="mt-1 font-heading text-[15px] font-bold leading-snug group-hover:underline group-hover:decoration-clay group-hover:underline-offset-2">
        {short.title}
      </Heading>
    </Link>
  );
}
