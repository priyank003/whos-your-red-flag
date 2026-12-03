import { createHash } from "node:crypto";
import {
  canVote,
  MAX_SEATS,
  ROLE_SEATS,
  timesOf,
  type HearingSeat,
  type HearingState,
} from "./hearing";
import { displayName } from "./names";
import { istDay, memoryLimit, redis } from "./store";

/**
 * Storage for voice hearings. Only the paperwork lives here (who sits where,
 * when it started, how people voted); the audio never touches this site.
 *
 * Keys, all expiring after a week:
 *   h:{id}     hash   n name, c created, o opener, s started, e cut short, x room closed
 *   hs:{id}    hash   identity -> seat JSON
 *   hv:{id}    hash   identity -> r | g
 *   hx:{id}    set    identities removed by the opener
 *   hd:{date}  string hearings opened today (IST), for the daily cap
 */

const KEEP_SECONDS = 7 * 24 * 3600;
const HEARINGS_PER_HOUR_PER_NETWORK = 3;

/** Hard ceiling on hearings opened per day, so one busy afternoon cannot use up the month's voice minutes. */
function dailyCap(): number {
  const raw = Number(process.env.HEARINGS_PER_DAY);
  return Number.isFinite(raw) && raw >= 0 ? raw : 25;
}

type Row = { n: string; c: string; o: string; s?: string; e?: string; x?: string };

/** A stable id for "this browser in this hearing". Rejoining gets the same seat back. */
export function hearingIdentity(device: string, id: string): string {
  return createHash("sha256").update(`${device}:${id}`).digest("hex").slice(0, 16);
}

function newId(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return [...bytes].map((b) => alphabet[b % alphabet.length]).join("");
}

function parseSeat(raw: string): HearingSeat | null {
  try {
    const seat = JSON.parse(raw) as HearingSeat;
    return typeof seat.identity === "string" && seat.role in ROLE_SEATS ? seat : null;
  } catch {
    return null;
  }
}

/** HGETALL comes back as a flat list with automatic parsing off, or as an object from the client's own handling. */
function asRecord(reply: unknown): Record<string, string> {
  if (Array.isArray(reply)) {
    const out: Record<string, string> = {};
    for (let i = 0; i + 1 < reply.length; i += 2) out[String(reply[i])] = String(reply[i + 1]);
    return out;
  }
  if (reply && typeof reply === "object") {
    return Object.fromEntries(Object.entries(reply as Record<string, unknown>).map(([k, v]) => [k, String(v)]));
  }
  return {};
}

function build(id: string, row: Row, seats: HearingSeat[], votes: Record<string, string>): HearingState {
  const now = Date.now();
  const base = {
    createdAt: Number(row.c),
    startedAt: row.s ? Number(row.s) : null,
    cutAt: row.e ? Number(row.e) : null,
  };
  const seated = new Map(seats.map((seat) => [seat.identity, seat]));
  // Only count votes from people who still hold a seat that is allowed to vote.
  const valid = Object.entries(votes).filter(([identity]) => {
    const seat = seated.get(identity);
    return seat ? canVote(seat.role) : false;
  });
  const revealed = now >= timesOf(base, now).voteEnd;
  return {
    id,
    slug: row.n,
    display: displayName(row.n),
    now,
    ...base,
    opener: row.o,
    seats,
    voted: valid.length,
    result: revealed
      ? { red: valid.filter(([, v]) => v === "r").length, green: valid.filter(([, v]) => v === "g").length }
      : null,
  };
}

// ---------------------------------------------------------------------------
// In-memory fallback
// ---------------------------------------------------------------------------

type MemoryHearing = { row: Row; seats: Map<string, HearingSeat>; votes: Map<string, string>; removed: Set<string> };
type HearingMemory = { hearings: Map<string, MemoryHearing>; perDay: Map<string, number> };

const globalForHearings = globalThis as unknown as { __rfbHearings?: HearingMemory };
const memory: HearingMemory = (globalForHearings.__rfbHearings ??= { hearings: new Map(), perDay: new Map() });

// ---------------------------------------------------------------------------
// Redis scripts
// ---------------------------------------------------------------------------

const CREATE_SCRIPT = `
local n = redis.call('INCR', KEYS[1])
if n == 1 then redis.call('EXPIRE', KEYS[1], 3600) end
if n > tonumber(ARGV[1]) then return -1 end
local d = redis.call('INCR', KEYS[2])
if d == 1 then redis.call('EXPIRE', KEYS[2], 172800) end
if d > tonumber(ARGV[2]) then return -2 end
redis.call('HSET', KEYS[3], 'n', ARGV[3], 'c', ARGV[4], 'o', ARGV[5])
redis.call('EXPIRE', KEYS[3], tonumber(ARGV[6]))
return 1
`;

const SEAT_SCRIPT = `
if redis.call('EXISTS', KEYS[1]) == 0 then return {-1, ''} end
if redis.call('SISMEMBER', KEYS[3], ARGV[1]) == 1 then return {-2, ''} end
local cur = redis.call('HGET', KEYS[2], ARGV[1])
if cur then return {1, cur} end
local all = redis.call('HVALS', KEYS[2])
if #all >= tonumber(ARGV[4]) then return {-3, ''} end
local taken = 0
local needle = '"role":"' .. ARGV[2] .. '"'
for _, v in ipairs(all) do
  if string.find(v, needle, 1, true) then taken = taken + 1 end
end
if taken >= tonumber(ARGV[5]) then return {-4, ''} end
redis.call('HSET', KEYS[2], ARGV[1], ARGV[3])
redis.call('EXPIRE', KEYS[2], tonumber(ARGV[6]))
return {1, ARGV[3]}
`;

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export type CreateOutcome = { status: "ok"; id: string } | { status: "limited" | "capped" };

export async function createHearing(slug: string, opener: (id: string) => string, ipHash: string): Promise<CreateOutcome> {
  const id = newId();
  const row: Row = { n: slug, c: String(Date.now()), o: opener(id) };
  const day = istDay();

  if (!redis) {
    if (!memoryLimit(`h:${ipHash}`, HEARINGS_PER_HOUR_PER_NETWORK, 3600)) return { status: "limited" };
    const today = (memory.perDay.get(day) ?? 0) + 1;
    memory.perDay.set(day, today);
    if (today > dailyCap()) return { status: "capped" };
    memory.hearings.set(id, { row, seats: new Map(), votes: new Map(), removed: new Set() });
    return { status: "ok", id };
  }

  const code = Number(
    await redis.eval(
      CREATE_SCRIPT,
      [`rl:h:${ipHash}`, `hd:${day}`, `h:${id}`],
      [String(HEARINGS_PER_HOUR_PER_NETWORK), String(dailyCap()), row.n, row.c, row.o, String(KEEP_SECONDS)],
    ),
  );
  if (code === 1) return { status: "ok", id };
  return { status: code === -2 ? "capped" : "limited" };
}

/** Undo a hearing whose voice room could not be created. */
export async function discardHearing(id: string): Promise<void> {
  if (!redis) {
    memory.hearings.delete(id);
    return;
  }
  await redis.del(`h:${id}`);
}

export async function getHearing(id: string): Promise<HearingState | null> {
  if (!redis) {
    const h = memory.hearings.get(id);
    return h ? build(id, h.row, [...h.seats.values()], Object.fromEntries(h.votes)) : null;
  }
  const pipe = redis.pipeline();
  pipe.hgetall(`h:${id}`);
  pipe.hgetall(`hs:${id}`);
  pipe.hgetall(`hv:${id}`);
  const [rowRaw, seatsRaw, votesRaw] = await pipe.exec();
  const row = asRecord(rowRaw) as Partial<Row>;
  if (!row.n || !row.c || !row.o) return null;
  const seats = Object.values(asRecord(seatsRaw))
    .map(parseSeat)
    .filter((seat): seat is HearingSeat => seat !== null);
  return build(id, row as Row, seats, asRecord(votesRaw));
}

export type SeatOutcome =
  | { status: "ok"; seat: HearingSeat }
  | { status: "missing" | "removed" | "full" | "role-full" };

/** Take a seat, or get back the seat this identity already holds. */
export async function claimSeat(id: string, seat: HearingSeat): Promise<SeatOutcome> {
  const cap = ROLE_SEATS[seat.role];
  if (!redis) {
    const h = memory.hearings.get(id);
    if (!h) return { status: "missing" };
    if (h.removed.has(seat.identity)) return { status: "removed" };
    const existing = h.seats.get(seat.identity);
    if (existing) return { status: "ok", seat: existing };
    if (h.seats.size >= MAX_SEATS) return { status: "full" };
    if ([...h.seats.values()].filter((s) => s.role === seat.role).length >= cap) return { status: "role-full" };
    h.seats.set(seat.identity, seat);
    return { status: "ok", seat };
  }
  const out = (await redis.eval(
    SEAT_SCRIPT,
    [`h:${id}`, `hs:${id}`, `hx:${id}`],
    [seat.identity, seat.role, JSON.stringify(seat), String(MAX_SEATS), String(cap), String(KEEP_SECONDS)],
  )) as (number | string)[];
  const code = Number(out[0]);
  if (code === 1) {
    const held = parseSeat(String(out[1]));
    return held ? { status: "ok", seat: held } : { status: "missing" };
  }
  return { status: code === -1 ? "missing" : code === -2 ? "removed" : code === -3 ? "full" : "role-full" };
}

/** Set a timestamp field once. Returns false if it was already set. */
async function stampOnce(id: string, field: "s" | "e" | "x"): Promise<boolean> {
  const value = String(Date.now());
  if (!redis) {
    const h = memory.hearings.get(id);
    if (!h || h.row[field]) return false;
    h.row[field] = value;
    return true;
  }
  return Number(await redis.hsetnx(`h:${id}`, field, value)) === 1;
}

export const startHearing = (id: string) => stampOnce(id, "s");
export const cutHearing = (id: string) => stampOnce(id, "e");
/** True for the one caller that should shut the voice room. */
export const markClosed = (id: string) => stampOnce(id, "x");

export async function castHearingVote(id: string, identity: string, side: "r" | "g"): Promise<void> {
  if (!redis) {
    memory.hearings.get(id)?.votes.set(identity, side);
    return;
  }
  const pipe = redis.pipeline();
  pipe.hset(`hv:${id}`, { [identity]: side });
  pipe.expire(`hv:${id}`, KEEP_SECONDS);
  await pipe.exec();
}

export async function removeSeat(id: string, identity: string): Promise<void> {
  if (!redis) {
    const h = memory.hearings.get(id);
    if (!h) return;
    h.removed.add(identity);
    h.seats.delete(identity);
    h.votes.delete(identity);
    return;
  }
  const pipe = redis.pipeline();
  pipe.sadd(`hx:${id}`, identity);
  pipe.expire(`hx:${id}`, KEEP_SECONDS);
  pipe.hdel(`hs:${id}`, identity);
  pipe.hdel(`hv:${id}`, identity);
  await pipe.exec();
}
