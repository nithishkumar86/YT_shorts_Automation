import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DayProgress } from "@/components/DayProgress";
import { SampleDataBanner } from "@/components/SampleDataBanner";
import { ShortCard } from "@/components/ShortCard";
import { ShortPlayer } from "@/components/ShortPlayer";
import { HeroSkeleton } from "@/components/Skeletons";
import { TemplateTag } from "@/components/TemplateTag";
import { isSampleMode } from "@/lib/env";
import { formatDuration, formatLongDate, todayIST } from "@/lib/format";
import { dayOfSeries } from "@/lib/labels";
import { youtubeWatchUrl } from "@/lib/player";
import { getLatestShorts } from "@/lib/queries";
import { SERIES_START_DATE, SITE_TAGLINE } from "@/lib/series";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

async function HomeContent() {
  const shorts = await getLatestShorts(7);
  const sample = isSampleMode();

  if (shorts.length === 0) {
    return (
      <section className="mx-auto max-w-xl rounded-3xl border border-ink/10 bg-paper/80 px-6 py-14 text-center">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-clay-dark">Starting soon</p>
        <h2 className="mt-3 font-heading text-3xl font-extrabold">Day 1 arrives {formatLongDate(SERIES_START_DATE)}</h2>
        <p className="mt-3 text-ink-soft">One short Claude Code lesson every morning by 9:00 AM IST, for 30 days.</p>
        <Link
          href="/days"
          className="mt-6 inline-flex rounded-full bg-ink px-5 py-2.5 text-sm font-bold text-cream hover:bg-ink/85"
        >
          See the 30 days
        </Link>
      </section>
    );
  }

  const [latest, ...rest] = shorts;
  const isToday = latest.publish_date === todayIST();
  const youtubeUrl = youtubeWatchUrl(latest);
  const duration = formatDuration(latest.duration_s);

  return (
    <>
      {sample && <SampleDataBanner />}
      <section aria-labelledby="latest-title" className="grid items-start gap-8 lg:grid-cols-[400px_1fr] lg:gap-14">
        <ShortPlayer short={latest} eager />

        <div className="lg:pt-8">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-clay-dark">
            {isToday ? "Today's Short" : "Latest Short"} · {dayOfSeries(latest.day_number)}
          </p>
          <div className="mt-3">
            <DayProgress day={latest.day_number} />
          </div>
          <h2
            id="latest-title"
            className="mt-4 text-balance font-heading text-3xl font-extrabold leading-tight sm:text-[2.6rem]"
          >
            {latest.title}
          </h2>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-ink-soft">
            <time dateTime={latest.publish_date}>{formatLongDate(latest.publish_date)}</time>
            {duration && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{duration}</span>
              </>
            )}
            <TemplateTag template={latest.template} />
          </div>
          {latest.description && (
            <p className="mt-5 max-w-prose text-pretty text-lg leading-relaxed">{latest.description}</p>
          )}
          <div className="mt-7 flex flex-wrap gap-3">
            {youtubeUrl && (
              <a
                href={youtubeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center rounded-full bg-clay px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-clay-dark"
              >
                Watch on YouTube
              </a>
            )}
            <Link
              href={`/shorts/${latest.slug}`}
              className="inline-flex items-center rounded-full border border-ink/20 px-5 py-2.5 text-sm font-bold transition-colors hover:border-ink/40 hover:bg-ink/5"
            >
              Script &amp; sources →
            </Link>
          </div>
        </div>
      </section>

      {rest.length > 0 && (
        <section aria-labelledby="more-heading" className="mt-16">
          <div className="mb-5 flex items-end justify-between gap-4">
            <h2 id="more-heading" className="font-heading text-2xl font-extrabold">
              Earlier Shorts
            </h2>
            <Link href="/days" className="text-sm font-bold text-clay-dark underline underline-offset-2">
              All 30 days →
            </Link>
          </div>
          <ul className="grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-6">
            {rest.map((s) => (
              <li key={s.id}>
                <ShortCard short={s} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

export default function HomePage() {
  return (
    <>
      <h1 className="sr-only">30 Days of Claude Code: {SITE_TAGLINE}</h1>
      <Suspense fallback={<HeroSkeleton />}>
        <HomeContent />
      </Suspense>
    </>
  );
}
