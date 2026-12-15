import "server-only";

export interface SupabaseConfig {
  url: string;
  key: string;
}

/**
 * Supabase settings for the PAGES (server-side only, never sent to the browser).
 * Pages use the publishable/anon key: it can read published Shorts and
 * nothing else. The secret key (SUPABASE_SECRET_KEY) is read only by the
 * /api/mcp route (src/lib/mcp/server.ts), never by pages.
 *
 * Returns null in development when nothing is configured, so the site can be
 * previewed with sample data. In production a missing value is an error.
 */
export function getSupabaseConfig(): SupabaseConfig | null {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_PUBLISHABLE_KEY?.trim();

  if (url && key) {
    if (key.startsWith("sb_secret_")) {
      throw new Error(
        "SUPABASE_PUBLISHABLE_KEY holds a SECRET key. Use the publishable (anon) key instead.",
      );
    }
    return { url: url.replace(/\/+$/, ""), key };
  }

  if (process.env.NODE_ENV === "development") return null;

  throw new Error(
    "Missing SUPABASE_URL or SUPABASE_PUBLISHABLE_KEY. Set them in the Render dashboard (or .env.local).",
  );
}

export function isSampleMode(): boolean {
  return process.env.NODE_ENV === "development" && getSupabaseConfig() === null;
}

/** Public base URL of the site, used for canonical links, Open Graph and the sitemap. */
export function getSiteUrl(): string {
  const raw =
    process.env.SITE_URL?.trim() ||
    process.env.RENDER_EXTERNAL_URL?.trim() ||
    "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}

export function getYoutubeChannelUrl(): string | null {
  const raw = process.env.YOUTUBE_CHANNEL_URL?.trim();
  if (!raw) return null;
  try {
    const u = new URL(raw);
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}
