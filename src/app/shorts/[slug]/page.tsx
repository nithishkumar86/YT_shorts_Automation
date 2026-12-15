import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrevNext } from "@/components/PrevNext";
import { SampleDataBanner } from "@/components/SampleDataBanner";
import { ShortPlayer } from "@/components/ShortPlayer";
import { TemplateTag } from "@/components/TemplateTag";
import { VideoJsonLd } from "@/components/VideoJsonLd";
import { getSiteUrl, isSampleMode } from "@/lib/env";
import { formatDuration, formatLongDate } from "@/lib/format";
import { dayOfSeries } from "@/lib/labels";
import { youtubeWatchUrl } from "@/lib/player";
import { getNeighbours, getShortBySlug } from "@/lib/queries";

/*
 * Rendered on every request (fresh data, metadata in <head>). The page reads
 * its data outside <Suspense>, so navigations to it wait for the data instead
 * of showing a loading skeleton. An unknown or hidden slug shows the not-found
 * page with a noindex tag; in production its HTTP status stays 200, because
 * the static shell has already started streaming (see Next.js "Status codes").
 */
export const instant = false;

export async function generateMetadata({ params }: PageProps<"/shorts/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const short = await getShortBySlug(slug);
  if (!short) return { title: "Short not found", robots: { index: false } };

  const description = short.description || `${dayOfSeries(short.day_number)}: ${short.title}`;
  const path = `/shorts/${short.slug}`;
  const image = { url: short.thumbnail_url, width: 1080, height: 1920, alt: short.title };
  return {
    title: short.title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "video.other",
      url: path,
      title: short.title,
      description,
      images: [image],
      videos: short.video_url ? [{ url: short.video_url, type: "video/mp4", width: 1080, height: 1920 }] : undefined,
    },
    twitter: { card: "summary_large_image", title: short.title, description, images: [short.thumbnail_url] },
  };
}

export default async function ShortPage({ params }: PageProps<"/shorts/[slug]">) {
  const { slug } = await params;
  const short = await getShortBySlug(slug);
  if (!short) notFound();

  const { prev, next } = await getNeighbours(short.day_number);
  const youtubeUrl = youtubeWatchUrl(short);
  const duration = formatDuration(short.duration_s);
  const pageUrl = `${getSiteUrl()}/shorts/${short.slug}`;

  return (
    <article>
      <VideoJsonLd short={short} pageUrl={pageUrl} />
      {isSampleMode() && <SampleDataBanner />}

      <div className="grid items-start gap-8 lg:grid-cols-[400px_1fr] lg:gap-14">
        <div className="lg:sticky lg:top-24">
          <ShortPlayer short={short} eager />
        </div>

        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-clay-dark">
            {dayOfSeries(short.day_number)}
          </p>
          <h1 className="mt-2 text-balance font-heading text-3xl font-extrabold leading-tight sm:text-4xl">
            {short.title}
          </h1>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-ink-soft">
            <time dateTime={short.publish_date}>{formatLongDate(short.publish_date)}</time>
            {duration && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{duration}</span>
              </>
            )}
            <TemplateTag template={short.template} />
          </div>

          {short.description && (
            <p className="mt-5 max-w-prose text-pretty text-lg leading-relaxed">{short.description}</p>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            {youtubeUrl && (
              <a
                href={youtubeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-clay px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-clay-dark"
              >
                Watch on YouTube
              </a>
            )}
            {short.source_url && (
              <a
                href={short.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-ink/20 px-5 py-2.5 text-sm font-bold transition-colors hover:border-ink/40 hover:bg-ink/5"
              >
                Official docs ↗
              </a>
            )}
          </div>

          {short.script && (
            <section aria-labelledby="script-heading" className="mt-10">
              <h2 id="script-heading" className="font-heading text-lg font-extrabold">
                What the video says
              </h2>
              <div className="script-text mt-3 max-w-prose rounded-2xl border border-ink/10 bg-paper/80 p-5 leading-relaxed text-ink">
                {short.script}
              </div>
              {short.source_url && (
                <p className="mt-3 text-sm text-ink-soft">
                  Source:{" "}
                  <a
                    href={short.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="break-all font-semibold text-clay-dark underline underline-offset-2"
                  >
                    {short.source_url.replace(/^https?:\/\//, "")}
                  </a>
                </p>
              )}
            </section>
          )}

          <div className="mt-10">
            <PrevNext prev={prev} next={next} />
          </div>
          <p className="mt-6 text-sm">
            <Link href="/days" className="font-semibold text-clay-dark underline underline-offset-2">
              See all 30 days
            </Link>
          </p>
        </div>
      </div>
    </article>
  );
}
