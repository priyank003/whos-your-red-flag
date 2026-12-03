import { connection } from "next/server";
import { displayName } from "@/lib/names";
import { leaderboardArt, renderShareImage } from "@/lib/og";
import { siteHost } from "@/lib/site";
import { getBoard } from "@/lib/store";

/** Link preview for the leaderboard: whoever is the number one red flag right now. */
export async function GET() {
  await connection();
  const board = await getBoard().catch(() => null);
  const first = board?.red[0];
  const top = first ? { display: displayName(first.slug), pct: Math.min(99, Math.max(1, Math.round(first.pct))) } : null;
  return renderShareImage(leaderboardArt(top, siteHost()), "card");
}
