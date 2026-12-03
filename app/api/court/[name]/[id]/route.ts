import { NextResponse, type NextRequest } from "next/server";
import { reportStatement, sustainStatement } from "@/lib/courtStore";
import { readDevice, rememberDevice } from "@/lib/device";
import { clientIpHash, sameOrigin } from "@/lib/request";
import { parseSlug } from "@/lib/validate";

const STATEMENT_ID = /^[0-9a-f]{10}$/;

/** Sustain (agree with) or report one statement. One of each per device. */
export async function POST(request: NextRequest, ctx: RouteContext<"/api/court/[name]/[id]">) {
  if (!sameOrigin(request)) {
    return NextResponse.json({ error: "Only accepted from this site." }, { status: 403 });
  }
  const { name, id } = await ctx.params;
  const slug = parseSlug(name);
  const body = (await request.json().catch(() => null)) as { action?: unknown } | null;
  const action = body?.action === "sustain" || body?.action === "report" ? body.action : null;
  if (!slug || !STATEMENT_ID.test(id) || !action) {
    return NextResponse.json({ error: "That did not make sense." }, { status: 400 });
  }

  const { device, isNew } = await readDevice();
  const ipHash = clientIpHash(request);
  try {
    const outcome =
      action === "sustain"
        ? await sustainStatement(slug, id, device, ipHash)
        : await reportStatement(slug, id, device, ipHash);
    if (outcome.status === "limited") {
      return NextResponse.json({ error: "Slow down. Order in the court." }, { status: 429 });
    }
    if (outcome.status === "missing") {
      return NextResponse.json({ error: "That statement is no longer on record." }, { status: 404 });
    }
    const response = NextResponse.json(outcome);
    if (isNew) rememberDevice(response, device);
    return response;
  } catch (error) {
    console.error("[court] store error", error);
    return NextResponse.json({ error: "The court clerk dropped the file. Try again." }, { status: 503 });
  }
}
