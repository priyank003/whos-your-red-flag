/**
 * Voice hearings: a private, link-only voice room where friends argue a name
 * out loud. This file is the shared rulebook (roles, seat limits, timings) and
 * is safe to import on both the server and in the browser.
 *
 * A hearing moves through fixed phases. The times are short on purpose: they
 * cap what one room can cost and keep the joke from outstaying its welcome.
 *
 *   lobby      people join; anyone seated can start once two are in
 *   arguments  ARGUE_MS of open mic for defendant, prosecution and defence
 *   voting     VOTE_MS for everyone except the defendant to vote
 *   verdict    VERDICT_MS to see the result together, then the room closes
 */

export type HearingRole = "defendant" | "prosecution" | "defence" | "jury";
export type HearingPhase = "lobby" | "arguments" | "voting" | "verdict" | "closed" | "expired";

export const MAX_SEATS = 8;
export const ROLE_SEATS: Record<HearingRole, number> = { defendant: 1, prosecution: 3, defence: 3, jury: MAX_SEATS };

export const LOBBY_MS = 20 * 60 * 1000;
export const ARGUE_MS = 8 * 60 * 1000;
export const VOTE_MS = 60 * 1000;
export const VERDICT_MS = 60 * 1000;

export const ROLES: { role: HearingRole; label: string; emoji: string; blurb: string }[] = [
  { role: "defendant", label: "Defendant", emoji: "🧍", blurb: "The name on trial. Speaks, cannot vote." },
  { role: "prosecution", label: "Prosecution", emoji: "🚩", blurb: "Argues it is a red flag." },
  { role: "defence", label: "Defence", emoji: "🟢", blurb: "Argues it is a green flag." },
  { role: "jury", label: "Jury", emoji: "⚖️", blurb: "Listens, reacts and votes. No mic." },
];

export function canSpeak(role: HearingRole): boolean {
  return role !== "jury";
}

export function canVote(role: HearingRole): boolean {
  return role !== "defendant";
}

export type HearingSeat = {
  identity: string;
  role: HearingRole;
  by: string;
  /** When the seat was taken. Used to count voice minutes. */
  at?: number;
};

export type HearingState = {
  id: string;
  slug: string;
  display: string;
  /** Server clock when this was produced, so browsers can correct their own. */
  now: number;
  createdAt: number;
  startedAt: number | null;
  /** Set when the opener calls for the verdict before the arguments run out. */
  cutAt: number | null;
  /** Identity of whoever opened the hearing. They can remove people and call the verdict. */
  opener: string;
  seats: HearingSeat[];
  /** How many votes are in. The split stays hidden until voting ends. */
  voted: number;
  result: { red: number; green: number } | null;
};

export type HearingTimes = { phase: HearingPhase; endsAt: number; argueEnd: number; voteEnd: number; closeAt: number };

export function timesOf(
  state: Pick<HearingState, "createdAt" | "startedAt" | "cutAt">,
  now: number,
): HearingTimes {
  if (state.startedAt === null) {
    const lobbyEnd = state.createdAt + LOBBY_MS;
    return {
      phase: now < lobbyEnd ? "lobby" : "expired",
      endsAt: lobbyEnd,
      argueEnd: Infinity,
      voteEnd: Infinity,
      closeAt: lobbyEnd,
    };
  }
  const argueEnd = Math.min(state.startedAt + ARGUE_MS, state.cutAt ?? Infinity);
  const voteEnd = argueEnd + VOTE_MS;
  const closeAt = voteEnd + VERDICT_MS;
  const phase: HearingPhase =
    now < argueEnd ? "arguments" : now < voteEnd ? "voting" : now < closeAt ? "verdict" : "closed";
  const endsAt = phase === "arguments" ? argueEnd : phase === "voting" ? voteEnd : closeAt;
  return { phase, endsAt, argueEnd, voteEnd, closeAt };
}

export type Verdict = "red" | "green" | "hung";

export function verdictOf(result: { red: number; green: number }): Verdict {
  if (result.red === result.green) return "hung";
  return result.red > result.green ? "red" : "green";
}

export const HEARING_ID = /^[a-z0-9]{12}$/;
