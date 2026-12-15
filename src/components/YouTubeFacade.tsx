"use client";

import { useState } from "react";
import { youtubeEmbedUrl } from "@/lib/player";
import { ShortThumb } from "./ShortThumb";

/**
 * Shows the thumbnail with a play button; the YouTube iframe (≈1 MB of
 * scripts) only loads when the visitor taps play.
 */
export function YouTubeFacade({
  videoId,
  title,
  thumbnail,
  sizes,
  eager,
}: {
  videoId: string;
  title: string;
  thumbnail: string;
  sizes: string;
  eager?: boolean;
}) {
  const [playing, setPlaying] = useState(false);

  if (playing) {
    return (
      <iframe
        src={youtubeEmbedUrl(videoId, true)}
        title={title}
        className="absolute inset-0 size-full"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => setPlaying(true)}
      className="group absolute inset-0 size-full cursor-pointer"
      aria-label={`Play video: ${title}`}
    >
      <ShortThumb src={thumbnail} alt="" sizes={sizes} eager={eager} />
      <span className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
      <span className="absolute left-1/2 top-1/2 grid size-[72px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-clay text-white shadow-xl ring-4 ring-white/30 transition-transform group-hover:scale-105">
        <svg viewBox="0 0 24 24" aria-hidden="true" className="ml-1 size-8 fill-current">
          <path d="M8 5.14v13.72a1 1 0 0 0 1.52.85l10.6-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14Z" />
        </svg>
      </span>
    </button>
  );
}
