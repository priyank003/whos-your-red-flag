import { connection, NextResponse, type NextRequest } from "next/server";
import { validateWitness } from "@/lib/court";
import { readDevice, rememberDevice } from "@/lib/device";
import {
  ARGUE_MS,
  canVote,
  HEARING_ID,
  LOBBY_MS,
  ROLE_SEATS,
  timesOf,
  VERDICT_MS,
  VOTE_MS,
  type HearingRole,
  type HearingState,
} from "@/lib/hearing";
import {
  castHearingVote,
  claimSeat,
  cutHearing,
  getHearing,
  hearingIdentity,
  markClosed,
  removeSeat,
  settleHearing,
  startHearing,
} from "@/lib/hearingStore";
import { closeVoiceRoom, removeFromVoiceRoom, voiceEnabled, voiceToken, voiceUrl } from "@/lib/livekit";
import { sameOrigin } from "@/lib/request";

type Ctx = RouteContext<"/api/hearing/[id]">;

const NO_STORE = { "Cache-Control": "no-store" };
const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers: NO_STORE });

/** Once a hearing is over, make sure its voice room is shut. Whoever asks first does the closing. */
async function tidy(state: HearingState): Promise<void> {
  const { phase } = timesOf(state, state.now);
  if (phase !== "closed" && phase !== "expired") return;
  if (!voiceEnabled() || !(await markClosed(state.id))) return;
  await closeVoiceRoom(state.id);
  // Swap the minutes set aside for this hearing for what it really used. If this
  // fails, the next hearing to open settles it instead.
  await settleHearing(state.id).catch((error) => console.error("[hearing] settle failed", error));
}

/** The hearing's paperwork: phase times, who is seated, and the result once voting ends. */
export async function GET(_request: NextRequest, ctx: Ctx) {
  await connection();
  const { id } = await ctx.params;
  if (!HEARING_ID.test(id)) return fail("No such hearing.", 404);
  try {
    const state = await getHearing(id);
    if (!state) return fail("No such hearing.", 404);
    await tidy(state);
    const { device, isNew } = await readDevice();
    return NextResponse.json({ state, you: isNew ? null : hearingIdentity(device, id) }, { headers: NO_STORE });
  } catch (error) {
    console.error("[hearing] store error", error);
    return fail("The court clerk dropped the file. Try again.", 503);
  }
}

export async function POST(request: NextRequest, ctx: Ctx) {
  if (!sameOrigin(request)) return fail("Only accepted from this site.", 403);
  const { id } = await ctx.params;
  if (!HEARING_ID.test(id)) return fail("No such hearing.", 404);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const action = typeof body?.action === "string" ? body.action : "";

  const { device, isNew } = await readDevice();
  const me = hearingIdentity(device, id);
  const done = (payload: Record<string, unknown>) => {
    const response = NextResponse.json(payload, { headers: NO_STORE });
    if (isNew) rememberDevice(response, device);
    return response;
  };

  try {
    const state = await getHearing(id);
    if (!state) return fail("No such hearing.", 404);
    const { phase, closeAt } = timesOf(state, state.now);
    const mySeat = state.seats.find((seat) => seat.identity === me);
    const fresh = async () => ({ state: (await getHearing(id)) ?? state, you: me });

    if (action === "join") {
      if (!voiceEnabled()) return fail("Voice hearings are not switched on.", 503);
      if (phase === "closed" || phase === "expired") return fail("This hearing is over.", 409);
      if (!mySeat && phase !== "lobby" && phase !== "arguments") {
        return fail("The arguments are over. You can still see the verdict.", 409);
      }
      const role = typeof body?.role === "string" && body.role in ROLE_SEATS ? (body.role as HearingRole) : null;
      if (!role) return fail("Pick a seat first.", 400);
      const witness = validateWitness(typeof body?.by === "string" ? body.by : "");
      if (!witness.ok) return fail(witness.error, 400);

      const outcome = await claimSeat(id, { identity: me, role, by: witness.by || "Anonymous", at: Date.now() });
      if (outcome.status === "removed") return fail("You were removed from this hearing.", 403);
      if (outcome.status === "full") return fail("This courtroom is full. Eight seats, all taken.", 409);
      if (outcome.status === "role-full") return fail("Those seats are taken. Pick another side.", 409);
      if (outcome.status !== "ok") return fail("No such hearing.", 404);

      // The pass lasts until the room is due to close, and no longer.
      const until = state.startedAt === null ? state.createdAt + LOBBY_MS + ARGUE_MS + VOTE_MS + VERDICT_MS : closeAt;
      const token = await voiceToken(id, outcome.seat, (until - state.now) / 1000);
      return done({ token, url: voiceUrl(), seat: outcome.seat, ...(await fresh()) });
    }

    if (!mySeat) return fail("Take a seat in the hearing first.", 403);

    if (action === "start") {
      if (phase !== "lobby") return fail("The hearing has already started.", 409);
      if (state.seats.length < 2) return fail("A hearing needs at least two people. Share the link.", 409);
      await startHearing(id);
      return done(await fresh());
    }

    if (action === "verdict") {
      if (me !== state.opener) return fail("Only whoever opened the hearing can call for the verdict.", 403);
      if (phase !== "arguments") return fail("There are no arguments to cut short right now.", 409);
      await cutHearing(id);
      return done(await fresh());
    }

    if (action === "vote") {
      const side = body?.side === "red" ? "r" : body?.side === "green" ? "g" : null;
      if (!side) return fail("Pick a verdict.", 400);
      if (!canVote(mySeat.role)) return fail("The defendant does not get a vote.", 403);
      if (phase !== "voting") return fail("Voting is not open right now.", 409);
      await castHearingVote(id, me, side);
      return done(await fresh());
    }

    if (action === "remove") {
      if (me !== state.opener) return fail("Only whoever opened the hearing can remove people.", 403);
      const target = typeof body?.identity === "string" ? body.identity : "";
      if (!/^[0-9a-f]{16}$/.test(target) || target === me) return fail("That did not make sense.", 400);
      await removeSeat(id, target);
      if (voiceEnabled()) await removeFromVoiceRoom(id, target);
      return done(await fresh());
    }

    return fail("That did not make sense.", 400);
  } catch (error) {
    console.error("[hearing] error", error);
    return fail("The court clerk dropped the file. Try again.", 503);
  }
}
