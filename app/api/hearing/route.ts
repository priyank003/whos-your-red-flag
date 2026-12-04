import { after, NextResponse } from "next/server";
import { readDevice, rememberDevice } from "@/lib/device";
import { createHearing, discardHearing, hearingIdentity } from "@/lib/hearingStore";
import { createVoiceRoom, voiceEnabled } from "@/lib/livekit";
import { clientIpHash, sameOrigin } from "@/lib/request";
import { SPECIALS } from "@/lib/specials";
import { count } from "@/lib/stats";
import { parseSlug } from "@/lib/validate";

const SPENT =
  "The court has used up its voice minutes for this month. Hearings are back on the 1st. The text courtroom is still open.";
const RECESS = "Court is in recess: the voice rooms are full for now. The text courtroom is still open.";

/** Open a private voice hearing on a name. Returns the link to share. */
export async function POST(request: Request) {
  if (!sameOrigin(request)) {
    return NextResponse.json({ error: "Hearings can only be opened from this site." }, { status: 403 });
  }
  if (!voiceEnabled()) {
    return NextResponse.json({ error: "Voice hearings are not switched on." }, { status: 503 });
  }
  const body = (await request.json().catch(() => null)) as { name?: unknown } | null;
  const slug = typeof body?.name === "string" ? parseSlug(body.name) : null;
  if (!slug || slug in SPECIALS) {
    return NextResponse.json({ error: "That name cannot be put on trial." }, { status: 400 });
  }

  const { device, isNew } = await readDevice();
  try {
    const outcome = await createHearing(slug, (id) => hearingIdentity(device, id), clientIpHash(request));
    if (outcome.status !== "ok") {
      const error =
        outcome.status === "spent"
          ? SPENT
          : outcome.status === "capped"
            ? RECESS
            : "You have opened a few hearings already. Finish one before starting another.";
      return NextResponse.json({ error }, { status: 429 });
    }

    try {
      await createVoiceRoom(outcome.id);
    } catch (error) {
      console.error("[hearing] voice room refused", error);
      await discardHearing(outcome.id);
      return NextResponse.json({ error: RECESS }, { status: 503 });
    }

    after(() => count("hearing"));
    const response = NextResponse.json({ id: outcome.id, path: `/hearing/${slug}/${outcome.id}` });
    if (isNew) rememberDevice(response, device);
    return response;
  } catch (error) {
    console.error("[hearing] store error", error);
    return NextResponse.json({ error: "The court clerk dropped the file. Try again." }, { status: 503 });
  }
}
