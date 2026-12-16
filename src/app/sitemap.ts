import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/env";
import { getSitemapShorts } from "@/lib/queries";

// Built per request (getSitemapShorts waits for a request), so new Shorts
// appear in the sitemap as soon as they are published.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = getSiteUrl();
  const shorts = await getSitemapShorts();
  const newest = shorts.reduce<string | undefined>(
    (max, s) => (!max || s.updated_at > max ? s.updated_at : max),
    undefined,
  );

  return [
    { url: `${site}/`, lastModified: newest, changeFrequency: "daily", priority: 1 },
    { url: `${site}/days`, lastModified: newest, changeFrequency: "daily", priority: 0.8 },
    { url: `${site}/thumbnails`, lastModified: newest, changeFrequency: "daily", priority: 0.5 },
    { url: `${site}/about`, changeFrequency: "monthly", priority: 0.3 },
    ...shorts.map((s) => ({
      url: `${site}/shorts/${s.slug}`,
      lastModified: s.updated_at,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ];
}
