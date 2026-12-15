import type { NextConfig } from "next";

type RemotePattern = Exclude<NonNullable<NonNullable<NextConfig["images"]>["remotePatterns"]>[number], URL>;

/**
 * Thumbnails come from the public "shorts" bucket in Supabase Storage. Only
 * that path of YOUR project is allowed through the image optimiser (falls back
 * to any *.supabase.co project when SUPABASE_URL is not set at build time).
 */
function supabaseImagePattern(): RemotePattern {
  let hostname = "**.supabase.co";
  try {
    if (process.env.SUPABASE_URL) hostname = new URL(process.env.SUPABASE_URL).hostname;
  } catch {
    // keep the fallback
  }
  return {
    protocol: "https",
    hostname,
    pathname: "/storage/v1/object/public/shorts/**",
  };
}

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  images: {
    remotePatterns: [supabaseImagePattern()],
    qualities: [75],
    // WebP only: AVIF encoding is too slow for a small (free-plan) CPU.
    formats: ["image/webp"],
    // Keep optimised thumbnails for a day (a re-uploaded thumbnail shows within 24 h).
    minimumCacheTTL: 60 * 60 * 24,
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
