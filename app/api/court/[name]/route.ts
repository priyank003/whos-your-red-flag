import { after, connection, NextResponse, type NextRequest } from "next/server";
import { validateStatement, validateWitness } from "@/lib/court";
import { fileStatement, getCourt } from "@/lib/courtStore";
import { clientIpHash, sameOrigin } from "@/lib/request";
import { SPECIALS } from "@/lib/specials";
import { count } from "@/lib/stats";
import { parseSlug } from "@/lib/validate";

/**
 * The courtroom for one name: statements for the prosecution and the defence.
 * Cached at the CDN for a few seconds, like vote counts, so a busy trial costs
 * a handful of Redis reads a minute.
 */
export async function GET(_request: NextRequest, ctx: RouteContext<"/api/court/[name]">) {
  await connection();
  const { name } = await ctx.params;
  const slug = parseSlug(name);
  if (!slug || slug in SPECIALS) return Response.json({ error: "No such case." }, { status: 404 });
  try {
    return Response.json(await getCourt(slug), {
      headers: { "Cache-Control": "public, max-age=0, s-maxage=10, stale-while-revalidate=30" },
    });
  } catch (error) {
    console.error("[court] store error", error);
    return Response.json(
      { open: true, red: [], green: [], counts: { red: 0, green: 0 }, stale: true },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
}

/** File a statement. */
export async function POST(request: NextRequest, ctx: RouteContext<"/api/court/[name]">) {
  if (!sameOrigin(request)) {
    return NextResponse.json({ error: "Statements are only accepted from this site." }, { status: 403 });
  }
  const { name } = await ctx.params;
  const slug = parseSlug(name);
  if (!slug || slug in SPECIALS) return NextResponse.json({ error: "No such case." }, { status: 404 });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const side = body?.side === "red" || body?.side === "green" ? body.side : null;
  if (!side || typeof body?.text !== "string") {
    return NextResponse.json({ error: "Pick a side and write a statement." }, { status: 400 });
  }
  const statement = validateStatement(body.text);
  if (!statement.ok) return NextResponse.json({ error: statement.error }, { status: 400 });
  const witness = validateWitness(typeof body.by === "string" ? body.by : "");
  if (!witness.ok) return NextResponse.json({ error: witness.error }, { status: 400 });

  try {
    const outcome = await fileStatement(slug, side, statement.text, witness.by, clientIpHash(request));
    if (outcome.status === "ok") {
      after(() => count("statement"));
      return NextResponse.json({ statement: outcome.statement });
    }
    if (outcome.status === "closed") {
      return NextResponse.json({ error: "Court is adjourned. No statements right now." }, { status: 403 });
    }
    return NextResponse.json(
      { error: "Too many statements from this network. Let someone else take the stand." },
      { status: 429 },
    );
  } catch (error) {
    console.error("[court] store error", error);
    return NextResponse.json({ error: "The court clerk dropped the file. Try again." }, { status: 503 });
  }
}
