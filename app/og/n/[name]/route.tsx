import type { NextRequest } from "next/server";
import { getNameResult } from "@/lib/names";
import { nameArt, renderShareImage } from "@/lib/og";
import { shownPct } from "@/lib/score";
import { siteHost } from "@/lib/site";
import { getVotes } from "@/lib/store";
import { parseSlug } from "@/lib/validate";

/** Share image for one name. Add "?fmt=story" for the 1080x1920 Instagram version. */
export async function GET(request: NextRequest, ctx: RouteContext<"/og/n/[name]">) {
  const { name } = await ctx.params;
  const slug = parseSlug(name);
  if (!slug) return new Response("Not a name.", { status: 404 });

  const result = getNameResult(slug);
  const votes = result.locked
    ? { red: 0, green: 0 }
    : await getVotes(slug).catch(() => ({ red: 0, green: 0 }));
  const pct = shownPct(result.base, votes.red, votes.green, result.locked);
  const params = request.nextUrl.searchParams;
  const format = params.get("fmt") === "story" ? "story" : "card";
  // "?kind=save" and "?kind=court" are the previews for the vote-to-save and courtroom links.
  const kind = params.get("kind") === "save" ? "save" : params.get("kind") === "court" ? "court" : "name";
  return renderShareImage(nameArt(result, pct, siteHost(), kind), format);
}
