import type { Short } from "./types";

export type PlayerChoice =
  | { kind: "youtube"; videoId: string }
  | { kind: "mp4"; src: string };

const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{6,20}$/;

/**
 * YouTube embed once the video is public on YouTube (free plays, and the views
 * count on the channel); until then, the MP4 from Supabase Storage.
 */
export function pickPlayer(
  short: Pick<Short, "youtube_status" | "youtube_video_id" | "video_url">,
): PlayerChoice {
  const id = short.youtube_video_id?.trim();
  if (short.youtube_status === "public" && id && YOUTUBE_ID_RE.test(id)) {
    return { kind: "youtube", videoId: id };
  }
  return { kind: "mp4", src: short.video_url };
}

export function youtubeWatchUrl(short: Pick<Short, "youtube_status" | "youtube_video_id">): string | null {
  const id = short.youtube_video_id?.trim();
  if (short.youtube_status !== "public" || !id || !YOUTUBE_ID_RE.test(id)) return null;
  return `https://www.youtube.com/shorts/${id}`;
}

export function youtubeEmbedUrl(videoId: string, autoplay = false): string {
  const params = new URLSearchParams({ playsinline: "1", rel: "0" });
  if (autoplay) params.set("autoplay", "1");
  return `https://www.youtube.com/embed/${videoId}?${params.toString()}`;
}
