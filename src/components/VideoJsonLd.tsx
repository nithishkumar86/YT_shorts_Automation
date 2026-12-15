import { toIsoDuration } from "@/lib/format";
import { pickPlayer, youtubeEmbedUrl } from "@/lib/player";
import type { Short } from "@/lib/types";

/** schema.org VideoObject, so Google can show the Short as a video result. */
export function VideoJsonLd({ short, pageUrl }: { short: Short; pageUrl: string }) {
  const player = pickPlayer(short);
  const data = {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: short.title,
    description: short.description || short.title,
    thumbnailUrl: [short.thumbnail_url],
    // published_at carries a timezone; fall back to 9:00 AM IST on the publish date.
    uploadDate: short.published_at ?? `${short.publish_date}T09:00:00+05:30`,
    duration: toIsoDuration(short.duration_s),
    contentUrl: short.video_url || undefined,
    embedUrl: player.kind === "youtube" ? youtubeEmbedUrl(player.videoId) : undefined,
    url: pageUrl,
    inLanguage: "en",
    transcript: short.script || undefined,
  };

  return (
    <script
      type="application/ld+json"
      // Escape "<" so text from the database can never close the script tag.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
