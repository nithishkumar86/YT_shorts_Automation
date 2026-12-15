import Link from "next/link";
import { getYoutubeChannelUrl } from "@/lib/env";
import { SITE_NAME } from "@/lib/series";

export function SiteFooter() {
  const channel = getYoutubeChannelUrl();
  return (
    <footer className="border-t border-ink/10 bg-cream-deep/60">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-ink-soft sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="space-y-1">
          <p className="font-heading font-bold text-ink">{SITE_NAME}</p>
          <p>
            An independent fan series. Not affiliated with or endorsed by Anthropic. Claude and Claude Code
            are trademarks of Anthropic, PBC.
          </p>
        </div>
        <ul className="flex shrink-0 items-center gap-4 font-semibold">
          <li>
            <Link href="/days" className="hover:text-ink">
              All days
            </Link>
          </li>
          {channel && (
            <li>
              <a href={channel} className="hover:text-ink" target="_blank" rel="noopener noreferrer">
                YouTube
              </a>
            </li>
          )}
        </ul>
      </div>
    </footer>
  );
}
