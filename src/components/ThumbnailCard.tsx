"use client";

import Image from "next/image";
import { useState } from "react";
import { formatDayDate } from "@/lib/format";
import { thumbnailDayLabel, thumbnailFileName } from "@/lib/thumbnails";
import { CARD_SIZES } from "./ShortCard";

type DownloadState = "idle" | "busy" | "error";

/** One published day on /thumbnails: the full 9:16 thumbnail, its label and a Download button. */
export function ThumbnailCard({
  day,
  slug,
  title,
  date,
  url,
}: {
  day: number;
  slug: string;
  title: string;
  date: string;
  url: string;
}) {
  const [failed, setFailed] = useState(false);
  const [download, setDownload] = useState<DownloadState>("idle");

  async function save() {
    setDownload("busy");
    try {
      // The PNG lives on another domain, where <a download> is ignored, so
      // fetch the original file and save it from a local blob URL instead.
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const objectUrl = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = thumbnailFileName(day, slug);
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 30_000);
      setDownload("idle");
    } catch {
      setDownload("error");
    }
  }

  return (
    <div>
      {failed ? (
        <div className="grid aspect-[9/16] place-items-center rounded-2xl bg-ink p-3 text-center ring-1 ring-ink/10">
          <p className="text-sm font-semibold text-cream/70">Thumbnail not ready</p>
        </div>
      ) : (
        <a href={url} target="_blank" rel="noopener noreferrer" className="group block rounded-2xl">
          <div className="relative aspect-[9/16] overflow-hidden rounded-2xl bg-ink shadow-[0_10px_30px_-12px_rgba(31,26,20,0.45)] ring-1 ring-ink/10 transition-transform duration-200 group-hover:-translate-y-0.5">
            <Image
              src={url}
              alt={title}
              fill
              sizes={CARD_SIZES}
              className="object-contain"
              loading="lazy"
              // Local sample SVGs (development only) skip the optimizer.
              unoptimized={url.startsWith("/")}
              onError={() => setFailed(true)}
            />
          </div>
          <span className="sr-only">(opens full size in a new tab)</span>
        </a>
      )}
      <p className="mt-2.5 text-[11px] font-bold uppercase tracking-wider text-clay-dark">
        {thumbnailDayLabel(day)} · {formatDayDate(date)}
      </p>
      <h2 className="mt-1 font-heading text-[15px] font-bold leading-snug">{title}</h2>
      <button
        type="button"
        onClick={save}
        disabled={failed || download === "busy"}
        className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-ink/20 px-3 py-2 text-sm font-bold transition-colors hover:border-ink/40 hover:bg-ink/5 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-ink/20 disabled:hover:bg-transparent"
      >
        <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="size-4">
          <path d="M10 2.75a.75.75 0 0 1 .75.75v7.69l2.72-2.72a.75.75 0 1 1 1.06 1.06l-4 4a.75.75 0 0 1-1.06 0l-4-4a.75.75 0 1 1 1.06-1.06l2.72 2.72V3.5a.75.75 0 0 1 .75-.75Z" />
          <path d="M3.5 13.25a.75.75 0 0 1 .75.75v1.25c0 .41.34.75.75.75h10a.75.75 0 0 0 .75-.75V14a.75.75 0 0 1 1.5 0v1.25A2.25 2.25 0 0 1 15 17.5H5a2.25 2.25 0 0 1-2.25-2.25V14a.75.75 0 0 1 .75-.75Z" />
        </svg>
        {download === "busy" ? "Downloading…" : "Download"}
      </button>
      <p role="status" className="text-xs font-semibold text-clay-dark">
        {download === "error" && <span className="mt-1.5 block">Download failed. Try again.</span>}
      </p>
    </div>
  );
}
