import { connection } from "next/server";
import { getTrial } from "@/lib/courtStore";
import { displayName } from "@/lib/names";
import { getBoard } from "@/lib/store";

export type BoardEntry = { slug: string; display: string; pct: number };
export type BoardResponse = {
  red: BoardEntry[];
  green: BoardEntry[];
  fight: (BoardEntry & { red: number; green: number }) | null;
  starter: { slug: string; display: string };
  /** Name with the most court statements filed today. */
  trial: { slug: string; display: string; count: number } | null;
};

/** Leaderboards. Cached at the CDN for 30 seconds: "live" enough, and nearly free. */
export async function GET() {
  await connection();
  try {
    // The courtroom is an extra: if it fails, the leaderboard still loads.
    const [board, trial] = await Promise.all([getBoard(), getTrial().catch(() => null)]);
    const row = (r: { slug: string; pct: number }): BoardEntry => ({
      slug: r.slug,
      display: displayName(r.slug),
      pct: Math.min(99, Math.max(1, Math.round(r.pct))),
    });
    const body: BoardResponse = {
      red: board.red.map(row),
      green: board.green.map(row),
      fight: board.fight ? { ...row(board.fight), red: board.fight.red, green: board.fight.green } : null,
      starter: { slug: board.starter, display: displayName(board.starter) },
      trial: trial ? { ...trial, display: displayName(trial.slug) } : null,
    };
    return Response.json(body, {
      headers: { "Cache-Control": "public, max-age=0, s-maxage=30, stale-while-revalidate=120" },
    });
  } catch (error) {
    console.error("[leaderboard] store error", error);
    return Response.json({ error: "Leaderboard is taking a nap." }, { status: 503 });
  }
}
