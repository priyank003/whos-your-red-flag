/** The site. */
export const SITE_NAME = "Who's Your Red Flag?";
/** The made-up office that issues the certificates. It is part of the joke, not the site's name. */
export const BUREAU = "Akhil Bharatiya Red Flag Bureau";
export const JUDGE = "Suzanne";
export const JUDGE_TITLE = "Chief Bestie Officer";

/** Absolute site URL, no trailing slash. Server side only. */
export function siteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/+$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return `https://${vercel}`;
  return "http://localhost:3000";
}

/** Host shown on shared images, for example "whosyourredflag.in". */
export function siteHost(): string {
  return siteUrl().replace(/^https?:\/\//, "");
}
