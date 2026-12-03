import { connection, type NextRequest } from "next/server";
import { getVotes } from "@/lib/store";
import { parseSlug } from "@/lib/validate";

/**
 * Current vote counts for one name. Cached at the CDN for a few seconds so a
 * name that is going viral is read from Redis a handful of times a minute,
 * not once per visitor.
 */
export async function GET(_request: NextRequest, ctx: RouteContext<"/api/votes/[name]">) {
  await connection();
  const { name } = await ctx.params;
  const slug = parseSlug(name);
  if (!slug) return Response.json({ error: "Not a name." }, { status: 404 });
  try {
    const counts = await getVotes(slug);
    return Response.json(counts, {
      headers: { "Cache-Control": "public, max-age=0, s-maxage=8, stale-while-revalidate=30" },
    });
  } catch (error) {
    console.error("[votes] store error", error);
    return Response.json({ red: 0, green: 0, stale: true }, { headers: { "Cache-Control": "no-store" } });
  }
}
