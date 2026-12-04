import { after, NextResponse } from "next/server";
import { readDevice, rememberDevice } from "@/lib/device";
import { clientIpHash, sameOrigin } from "@/lib/request";
import { shownPct } from "@/lib/score";
import { baseOf } from "@/lib/names";
import { SPECIALS } from "@/lib/specials";
import { count } from "@/lib/stats";
import { castVote } from "@/lib/store";
import { parseSlug } from "@/lib/validate";

export async function POST(request: Request) {
  if (!sameOrigin(request)) {
    return NextResponse.json({ error: "Votes are only accepted from this site." }, { status: 403 });
  }

  const body = (await request.json().catch(() => null)) as { name?: unknown; side?: unknown } | null;
  const slug = typeof body?.name === "string" ? parseSlug(body.name) : null;
  const side = body?.side === "red" ? "r" : body?.side === "green" ? "g" : null;
  if (!slug || !side) {
    return NextResponse.json({ error: "That vote did not make sense." }, { status: 400 });
  }
  if (slug in SPECIALS) {
    return NextResponse.json({ error: "This file is sealed. No voting." }, { status: 400 });
  }

  const { device, isNew } = await readDevice();

  let outcome;
  try {
    outcome = await castVote(slug, side, device, clientIpHash(request));
  } catch (error) {
    console.error("[vote] store error", error);
    return NextResponse.json({ error: "The bureau's register is jammed. Try again." }, { status: 503 });
  }

  if (outcome.status === "limited") {
    return NextResponse.json(
      { error: "Too many votes from this network. Take a chai break and try later." },
      { status: 429 },
    );
  }

  if (outcome.status === "ok") after(() => count(side === "r" ? "vote_red" : "vote_green"));

  const response = NextResponse.json({
    status: outcome.status,
    red: outcome.red,
    green: outcome.green,
    pct: shownPct(baseOf(slug), outcome.red, outcome.green),
  });
  if (isNew) rememberDevice(response, device);
  return response;
}
