import type { Metadata } from "next";
import { Suspense } from "react";
import { ComingCard } from "@/components/ComingCard";
import { SampleDataBanner } from "@/components/SampleDataBanner";
import { GridSkeleton } from "@/components/Skeletons";
import { ThumbnailCard } from "@/components/ThumbnailCard";
import { isSampleMode } from "@/lib/env";
import { todayIST } from "@/lib/format";
import { getSchedule } from "@/lib/queries";
import { SERIES_DAYS } from "@/lib/series";
import type { Short } from "@/lib/types";

export const metadata: Metadata = {
  title: "Thumbnails",
  description: "Every day's thumbnail, Day 1 to Day 30, at full size and ready to download.",
  alternates: { canonical: "/thumbnails" },
};

// Same grid as /days.
const GRID = "grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 sm:gap-x-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6";

/** Only the fields the card needs, so the rest of the row (script etc.) stays on the server. */
function Thumb({ short }: { short: Short }) {
  return (
    <ThumbnailCard
      day={short.day_number}
      slug={short.slug}
      title={short.title}
      date={short.publish_date}
      url={short.thumbnail_url}
    />
  );
}

async function ThumbnailsGrid() {
  const { pilot, days } = await getSchedule();
  const today = todayIST();
  const published = days.filter((d) => d.kind === "published").length;

  return (
    <>
      {isSampleMode() && <SampleDataBanner />}
      <p className="mb-6 text-sm font-semibold text-ink-soft">
        {published} of {SERIES_DAYS} days published
      </p>
      <ol className={GRID}>
        {pilot && (
          <li>
            <Thumb short={pilot} />
          </li>
        )}
        {days.map((entry) => (
          <li key={entry.day}>
            {entry.kind === "published" ? (
              <Thumb short={entry.short} />
            ) : (
              <ComingCard day={entry.day} date={entry.date} today={today} />
            )}
          </li>
        ))}
      </ol>
    </>
  );
}

export default function ThumbnailsPage() {
  return (
    <>
      <header className="mb-6 max-w-2xl">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-clay-dark">The series</p>
        <h1 className="mt-2 font-heading text-3xl font-extrabold sm:text-4xl">Thumbnails</h1>
        <p className="mt-3 text-lg text-ink-soft">
          Every day&apos;s thumbnail, day by day. Tap one to open it full size, or download the PNG.
        </p>
      </header>
      <Suspense fallback={<GridSkeleton count={12} />}>
        <ThumbnailsGrid />
      </Suspense>
    </>
  );
}
