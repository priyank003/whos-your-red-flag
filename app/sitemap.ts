import type { MetadataRoute } from "next";
import { CURATED_SLUGS } from "@/lib/names";
import { siteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  return [
    { url: base, priority: 1 },
    { url: `${base}/jodi`, priority: 0.8 },
    { url: `${base}/leaderboard`, priority: 0.8 },
    ...CURATED_SLUGS.map((slug) => ({ url: `${base}/n/${slug}`, priority: 0.6 })),
  ];
}
