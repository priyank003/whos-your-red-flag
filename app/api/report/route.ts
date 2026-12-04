import { after, NextResponse } from "next/server";
import { count } from "@/lib/stats";
import { clientIpHash, sameOrigin } from "@/lib/request";
import { saveReport } from "@/lib/store";

const REASONS = new Set(["offensive", "identity", "real-person", "other"]);

export async function POST(request: Request) {
  if (!sameOrigin(request)) {
    return NextResponse.json({ error: "Reports are only accepted from this site." }, { status: 403 });
  }
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const name = typeof body?.name === "string" ? body.name.trim().slice(0, 40) : "";
  const reason = typeof body?.reason === "string" && REASONS.has(body.reason) ? body.reason : "";
  const details = typeof body?.details === "string" ? body.details.trim().slice(0, 500) : "";
  if (!name || !reason) {
    return NextResponse.json({ error: "Please give a name and pick a reason." }, { status: 400 });
  }
  try {
    const saved = await saveReport(
      { name, reason, details, at: new Date().toISOString() },
      clientIpHash(request),
    );
    if (!saved) {
      return NextResponse.json({ error: "Too many reports from this network. Try again in an hour." }, { status: 429 });
    }
    after(() => count("report"));
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[report] store error", error);
    return NextResponse.json({ error: "Could not save the report. Please try again." }, { status: 503 });
  }
}
