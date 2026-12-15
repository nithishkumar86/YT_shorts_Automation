import { getImageProps } from "next/image";
import { pickPlayer } from "@/lib/player";
import type { Short } from "@/lib/types";
import { YouTubeFacade } from "./YouTubeFacade";

const PLAYER_SIZES = "(min-width: 1024px) 400px, min(100vw, 420px)";

/** Optimised (WebP, ~750px) version of the thumbnail for the <video> poster. */
function posterUrl(thumbnail: string): string {
  if (!thumbnail || thumbnail.startsWith("/")) return thumbnail;
  const { props } = getImageProps({ src: thumbnail, alt: "", width: 360, height: 640, quality: 75 });
  return props.src;
}

/**
 * 9:16 player: YouTube embed once the video is public there, otherwise the MP4
 * from Supabase Storage (inline on iPhone, only metadata preloaded).
 */
export function ShortPlayer({ short, eager = false }: { short: Short; eager?: boolean }) {
  const choice = pickPlayer(short);

  return (
    <div className="relative mx-auto aspect-[9/16] w-full max-w-[420px] overflow-hidden rounded-[1.75rem] bg-ink shadow-[0_24px_60px_-20px_rgba(31,26,20,0.55)] ring-1 ring-ink/15 lg:max-w-[400px]">
      {choice.kind === "youtube" ? (
        <YouTubeFacade
          videoId={choice.videoId}
          title={short.title}
          thumbnail={short.thumbnail_url}
          sizes={PLAYER_SIZES}
          eager={eager}
        />
      ) : (
        <video
          className="absolute inset-0 size-full bg-ink object-contain"
          src={choice.src || undefined}
          poster={posterUrl(short.thumbnail_url)}
          controls
          playsInline
          preload="metadata"
          aria-label={`Video: ${short.title}`}
        >
          {choice.src && (
            <a href={choice.src} className="text-cream underline">
              Download the video
            </a>
          )}
        </video>
      )}
    </div>
  );
}
