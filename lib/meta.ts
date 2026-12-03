import type { Metadata } from "next";
import { SITE_NAME } from "./site";

/**
 * Link-preview tags for one page, in the form every chat and social app reads:
 * Open Graph for WhatsApp, Instagram, Facebook, LinkedIn, iMessage, Telegram,
 * Slack and Discord, plus the large-image card for X.
 *
 * Next.js replaces a parent's `openGraph` object rather than merging into it,
 * so the site name and locale are repeated here for every page.
 */
export function preview({
  title,
  description,
  path,
  image,
  alt,
}: {
  /** The hook shown in bold under the image. Aim for under 60 characters. */
  title: string;
  description: string;
  /** Page path the preview points at. */
  path: string;
  /** Path of the 1200x630 preview image. */
  image: string;
  alt: string;
}): Pick<Metadata, "openGraph" | "twitter"> {
  return {
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: "en_IN",
      url: path,
      title,
      description,
      images: [{ url: image, width: 1200, height: 630, alt, type: "image/png" }],
    },
    twitter: { card: "summary_large_image", title, description, images: [{ url: image, alt }] },
  };
}
