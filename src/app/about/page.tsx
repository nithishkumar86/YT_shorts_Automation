import type { Metadata } from "next";
import Link from "next/link";
import { getYoutubeChannelUrl } from "@/lib/env";
import { formatLongDate } from "@/lib/format";
import { SERIES_START_DATE, SITE_NAME } from "@/lib/series";

export const metadata: Metadata = {
  title: "About",
  description: `What ${SITE_NAME} is: one short, accurate Claude Code lesson every day for 30 days.`,
  alternates: { canonical: "/about" },
};

const FORMATS = [
  ["Flow", "how a feature works, step by step"],
  ["Quiz", "test yourself in under a minute"],
  ["Myth vs Fact", "common misunderstandings, corrected"],
  ["Old vs New", "the way you did it before, and the better way"],
  ["Checklist", "what to set up, in order"],
  ["Shortcuts", "keys and commands worth remembering"],
  ["Spotlight", "one feature, up close"],
];

export default function AboutPage() {
  const channel = getYoutubeChannelUrl();
  return (
    <div className="mx-auto max-w-2xl">
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-clay-dark">About</p>
      <h1 className="mt-2 font-heading text-3xl font-extrabold sm:text-4xl">{SITE_NAME}</h1>
      <div className="mt-5 space-y-4 text-lg leading-relaxed">
        <p>
          Starting {formatLongDate(SERIES_START_DATE)}, a new vertical video arrives here every morning by
          9:00 AM IST. Each one explains a single Claude Code feature in about a minute.
        </p>
        <p>
          Every Short is checked against the official Claude Code documentation, and each page links to the
          source it came from, together with the full script.
        </p>
      </div>

      <h2 className="mt-10 font-heading text-xl font-extrabold">The formats</h2>
      <ul className="mt-4 divide-y divide-ink/10 rounded-2xl border border-ink/10 bg-paper/80">
        {FORMATS.map(([name, what]) => (
          <li key={name} className="flex gap-3 px-5 py-3">
            <span className="w-32 shrink-0 font-heading text-sm font-bold">{name}</span>
            <span className="text-ink-soft">{what}</span>
          </li>
        ))}
      </ul>

      <div className="mt-10 flex flex-wrap gap-3">
        {channel && (
          <a
            href={channel}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex rounded-full bg-clay px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-clay-dark"
          >
            Subscribe on YouTube
          </a>
        )}
        <Link
          href="/days"
          className="inline-flex rounded-full border border-ink/20 px-5 py-2.5 text-sm font-bold hover:border-ink/40 hover:bg-ink/5"
        >
          See all 30 days
        </Link>
      </div>

      <p className="mt-10 text-sm text-ink-soft">
        {SITE_NAME} is an independent fan series. It is not affiliated with or endorsed by Anthropic.
      </p>
    </div>
  );
}
