import type { NextRequest } from "next/server";
import { getJodiResult } from "@/lib/jodi";
import { jodiArt, renderShareImage } from "@/lib/og";
import { siteHost } from "@/lib/site";
import { parseSlug } from "@/lib/validate";

/** Share image for a Jodi Report. Add "?fmt=story" for the Instagram version. */
export async function GET(request: NextRequest, ctx: RouteContext<"/og/jodi/[a]/[b]">) {
  const { a, b } = await ctx.params;
  const slugA = parseSlug(a);
  const slugB = parseSlug(b);
  if (!slugA || !slugB) return new Response("Not a jodi.", { status: 404 });
  const format = request.nextUrl.searchParams.get("fmt") === "story" ? "story" : "card";
  return renderShareImage(jodiArt(getJodiResult(slugA, slugB), siteHost()), format);
}
