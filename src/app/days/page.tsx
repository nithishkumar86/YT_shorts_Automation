import type { Metadata } from "next";
import { Suspense } from "react";
import { ComingCard } from "@/components/ComingCard";
import { SampleDataBanner } from "@/components/SampleDataBanner";
import { ShortCard } from "@/components/ShortCard";
import { GridSkeleton } from "@/components/Skeletons";
import { isSampleMode } from "@/lib/env";
import { todayIST } from "@/lib/format";
import { getSchedule } from "@/lib/queries";
import { SERIES_DAYS } from "@/lib/series";

export const metadata: Metadata = {
  title: "Day by day",
  description: "All 30 Claude Code Shorts, Day 1 to Day 30. A new one arrives every morning by 9:00 AM IST.",
  alternates: { canonical: "/days" },
};

const GRID = "grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 sm:gap-x-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6";

async function DaysGrid() {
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
            <ShortCard short={pilot} headingLevel="h2" />
          </li>
        )}
        {days.map((entry) => (
          <li key={entry.day}>
            {entry.kind === "published" ? (
              <ShortCard short={entry.short} headingLevel="h2" />
            ) : (
              <ComingCard day={entry.day} date={entry.date} today={today} />
            )}
          </li>
        ))}
      </ol>
    </>
  );
}

export default function DaysPage() {
  return (
    <>
      <header className="mb-6 max-w-2xl">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-clay-dark">The series</p>
        <h1 className="mt-2 font-heading text-3xl font-extrabold sm:text-4xl">Day by day</h1>
        <p className="mt-3 text-lg text-ink-soft">
          Thirty days, one Claude Code lesson each. A new Short arrives every morning by 9:00 AM IST.
        </p>
      </header>
      <Suspense fallback={<GridSkeleton count={12} />}>
        <DaysGrid />
      </Suspense>
    </>
  );
}
