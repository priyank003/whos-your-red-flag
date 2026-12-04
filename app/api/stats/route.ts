import { timingSafeEqual } from "node:crypto";
import { connection } from "next/server";
import { voiceBudget } from "@/lib/hearingStore";
import { getStats } from "@/lib/stats";

/**
 * The owner's numbers. Needs the STATS_KEY environment variable, sent back in
 * the x-stats-key header. With no key set, this route does not exist.
 */
export async function GET(request: Request) {
  await connection();
  const key = process.env.STATS_KEY ?? "";
  const given = request.headers.get("x-stats-key") ?? "";
  const a = Buffer.from(key);
  const b = Buffer.from(given);
  if (key.length < 12 || a.length !== b.length || !timingSafeEqual(a, b)) {
    return Response.json({ error: "Not found." }, { status: 404, headers: { "Cache-Control": "no-store" } });
  }
  try {
    const [stats, voice] = await Promise.all([getStats(30), voiceBudget().catch(() => null)]);
    return Response.json({ ...stats, voice }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[stats] store error", error);
    return Response.json({ error: "Could not read the numbers." }, { status: 503 });
  }
}
