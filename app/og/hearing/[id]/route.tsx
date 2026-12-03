import type { NextRequest } from "next/server";
import { HEARING_ID } from "@/lib/hearing";
import { getHearing } from "@/lib/hearingStore";
import { hearingArt, renderShareImage, summonsArt } from "@/lib/og";
import { siteHost } from "@/lib/site";

/** Share image for a hearing: the summons, then the verdict. Add "?fmt=story" for the Instagram version. */
export async function GET(request: NextRequest, ctx: RouteContext<"/og/hearing/[id]">) {
  const { id } = await ctx.params;
  if (!HEARING_ID.test(id)) return new Response("No such hearing.", { status: 404 });
  const state = await getHearing(id).catch(() => null);
  if (!state) return new Response("No such hearing.", { status: 404 });
  const format = request.nextUrl.searchParams.get("fmt") === "story" ? "story" : "card";
  // Before the vote closes this is the invitation; afterwards it is the verdict.
  // The page links to them under different addresses, so chat apps do not show a stale one.
  const art = state.result ? hearingArt(state.display, state.result, siteHost()) : summonsArt(state.display, siteHost());
  return renderShareImage(art, format);
}
