import { connection, type NextRequest } from "next/server";
import { displayName } from "@/lib/names";
import { MIN_VOTES_FOR_BOARD } from "@/lib/score";
import { specialKey } from "@/lib/specials";
import { getRank } from "@/lib/store";
import { parseSlug } from "@/lib/validate";

export type RankResponse =
  | {
      status: "ranked" | "unlisted";
      slug: string;
      display: string;
      /** Red-flag percentage, 1 to 99. */
      pct: number;
      flag: "red" | "green";
      /** Place on its own side of the board. For an unlisted name, the place it would take. */
      rank: number;
      of: number;
      /** Votes still needed before an unlisted name joins the board. */
      need: number;
    }
  | { status: "sealed"; slug: string; display: string };

/** Where one name stands on the leaderboard. Cached at the CDN like the board itself. */
export async function GET(_request: NextRequest, ctx: RouteContext<"/api/rank/[name]">) {
  await connection();
  const { name } = await ctx.params;
  const slug = parseSlug(name);
  if (!slug) return Response.json({ error: "Not a name." }, { status: 404 });
  const headers = { "Cache-Control": "public, max-age=0, s-maxage=30, stale-while-revalidate=120" };
  const display = displayName(slug);
  // Easter-egg files have fixed verdicts and take no votes, so they have no rank.
  if (specialKey(slug)) return Response.json({ status: "sealed", slug, display } satisfies RankResponse, { headers });
  try {
    const rank = await getRank(slug);
    if (!rank) return Response.json({ error: "No file under that name." }, { status: 404 });
    const body: RankResponse = {
      status: rank.listed ? "ranked" : "unlisted",
      slug,
      display,
      pct: Math.min(99, Math.max(1, Math.round(rank.pct))),
      flag: rank.pct >= 50 ? "red" : "green",
      rank: rank.rank,
      of: rank.of,
      need: rank.listed ? 0 : Math.max(1, MIN_VOTES_FOR_BOARD - rank.votes),
    };
    return Response.json(body, { headers });
  } catch (error) {
    console.error("[rank] store error", error);
    return Response.json({ error: "The rankings register is out for chai." }, { status: 503 });
  }
}
