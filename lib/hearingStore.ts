import { createHash } from "node:crypto";
import {
  ARGUE_MS,
  canVote,
  LOBBY_MS,
  MAX_SEATS,
  ROLE_SEATS,
  timesOf,
  type HearingSeat,
  type HearingState,
  VERDICT_MS,
  VOTE_MS,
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
 *
 * And for the monthly voice budget (see "The voice budget" below):
 *   hm:{YYYY-MM}  string  voice minutes spent or set aside this month
 *   hopen         zset    hearings not yet settled, scored by when they must be over
 */

const KEEP_SECONDS = 7 * 24 * 3600;
const HEARINGS_PER_HOUR_PER_NETWORK = 3;

/** Hard ceiling on hearings opened per day, so one busy afternoon cannot use up the month's voice minutes. */
function dailyCap(): number {
  const raw = Number(process.env.HEARINGS_PER_DAY);
  return Number.isFinite(raw) && raw >= 0 ? raw : 8;
}

// ---------------------------------------------------------------------------
// The voice budget
// ---------------------------------------------------------------------------
//
// The voice provider's free plan gives a fixed number of "participant minutes"
// a month (one person connected for one minute) and then refuses connections
// until the 1st. The site keeps its own count so that it stops opening
// hearings a little before that, with a proper message, and never strands a
// room half way through.
//
// Opening a hearing sets aside the most it could possibly use: every seat
// filled for the whole life of the room. When the hearing is over the set-aside
// is swapped for what it really used, counted from when each person took
// their seat. Nobody has to be watching for that to happen: every new hearing
// first settles any old ones that are past their time.

/** Minutes of voice the site may use in a calendar month (UTC, like the provider's). 0 stops hearings. */
export function monthlyBudget(): number {
  const raw = Number(process.env.VOICE_MINUTES_PER_MONTH);
  return Number.isFinite(raw) && raw >= 0 ? Math.floor(raw) : 4500;
}

/** The longest a room can exist: a full waiting room, then arguments, voting and verdict. */
const ROOM_LIFE_MS = LOBBY_MS + ARGUE_MS + VOTE_MS + VERDICT_MS;
/** What one hearing could use at the very most. Set aside when it opens. */
const RESERVE_MINUTES = Math.ceil((MAX_SEATS * ROOM_LIFE_MS) / 60_000);
const MONTH_KEEP_SECONDS = 70 * 24 * 3600;

function monthOf(now: number): string {
  return new Date(now).toISOString().slice(0, 7);
}

/** Minutes a finished hearing really used: each seat, from when it was taken until the room ended. */
function minutesUsed(row: Row, seats: HearingSeat[], now: number): number {
  const base = { createdAt: Number(row.c), startedAt: row.s ? Number(row.s) : null, cutAt: row.e ? Number(row.e) : null };
  const end = Math.min(timesOf(base, now).closeAt, now);
  let total = 0;
  for (const seat of seats) {
    // A seat with no recorded time is counted from the start, to stay on the safe side.
    const from = Math.min(seat.at ?? base.createdAt, end);
    total += Math.ceil((end - from) / 60_000);
  }
  return Math.min(total, RESERVE_MINUTES);
}

type Row = {
  n: string;
  c: string;
  o: string;
  s?: string;
  e?: string;
  x?: string;
  /** Month whose budget this hearing draws on, and the minutes set aside for it. */
  m?: string;
  r?: string;
  /** Set once the set-aside has been swapped for the real figure. */
  b?: string;
};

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
type HearingMemory = {
  hearings: Map<string, MemoryHearing>;
  perDay: Map<string, number>;
  months: Map<string, number>;
  open: Map<string, number>;
};

const globalForHearings = globalThis as unknown as { __rfbHearings?: HearingMemory };
const memory: HearingMemory = (globalForHearings.__rfbHearings ??= {
  hearings: new Map(),
  perDay: new Map(),
  months: new Map(),
  open: new Map(),
});
// A dev server that was running before the budget existed keeps its old store.
memory.months ??= new Map();
memory.open ??= new Map();

// ---------------------------------------------------------------------------
// Redis scripts
// ---------------------------------------------------------------------------

const CREATE_SCRIPT = `
local used = tonumber(redis.call('GET', KEYS[4]) or '0')
if used + tonumber(ARGV[8]) > tonumber(ARGV[7]) then return -3 end
local n = redis.call('INCR', KEYS[1])
if n == 1 then redis.call('EXPIRE', KEYS[1], 3600) end
if n > tonumber(ARGV[1]) then return -1 end
local d = redis.call('INCR', KEYS[2])
if d == 1 then redis.call('EXPIRE', KEYS[2], 172800) end
if d > tonumber(ARGV[2]) then return -2 end
redis.call('HSET', KEYS[3], 'n', ARGV[3], 'c', ARGV[4], 'o', ARGV[5], 'm', ARGV[9], 'r', ARGV[8])
redis.call('EXPIRE', KEYS[3], tonumber(ARGV[6]))
redis.call('INCRBY', KEYS[4], tonumber(ARGV[8]))
redis.call('EXPIRE', KEYS[4], tonumber(ARGV[10]))
redis.call('ZADD', KEYS[5], tonumber(ARGV[11]), ARGV[12])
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

/** "spent" means the month's voice budget cannot cover another hearing. */
export type CreateOutcome = { status: "ok"; id: string } | { status: "limited" | "capped" | "spent" };

export async function createHearing(slug: string, opener: (id: string) => string, ipHash: string): Promise<CreateOutcome> {
  const id = newId();
  const now = Date.now();
  const month = monthOf(now);
  const row: Row = { n: slug, c: String(now), o: opener(id), m: month, r: String(RESERVE_MINUTES) };
  const day = istDay();
  const due = now + ROOM_LIFE_MS;

  // Hand back whatever finished hearings did not use before judging the budget.
  await settleDue().catch((error) => console.error("[hearing] settle failed", error));

  if (!redis) {
    const used = memory.months.get(month) ?? 0;
    if (used + RESERVE_MINUTES > monthlyBudget()) return { status: "spent" };
    if (!memoryLimit(`h:${ipHash}`, HEARINGS_PER_HOUR_PER_NETWORK, 3600)) return { status: "limited" };
    const today = (memory.perDay.get(day) ?? 0) + 1;
    memory.perDay.set(day, today);
    if (today > dailyCap()) return { status: "capped" };
    memory.hearings.set(id, { row, seats: new Map(), votes: new Map(), removed: new Set() });
    memory.months.set(month, used + RESERVE_MINUTES);
    memory.open.set(id, due);
    return { status: "ok", id };
  }

  const code = Number(
    await redis.eval(
      CREATE_SCRIPT,
      [`rl:h:${ipHash}`, `hd:${day}`, `h:${id}`, `hm:${month}`, "hopen"],
      [
        String(HEARINGS_PER_HOUR_PER_NETWORK),
        String(dailyCap()),
        row.n,
        row.c,
        row.o,
        String(KEEP_SECONDS),
        String(monthlyBudget()),
        String(RESERVE_MINUTES),
        month,
        String(MONTH_KEEP_SECONDS),
        String(due),
        id,
      ],
    ),
  );
  if (code === 1) return { status: "ok", id };
  return { status: code === -3 ? "spent" : code === -2 ? "capped" : "limited" };
}

/** Undo a hearing whose voice room could not be created, and give back its set-aside minutes. */
export async function discardHearing(id: string): Promise<void> {
  if (!redis) {
    const h = memory.hearings.get(id);
    if (h?.row.m && !h.row.b) {
      memory.months.set(h.row.m, (memory.months.get(h.row.m) ?? 0) - Number(h.row.r ?? 0));
    }
    memory.open.delete(id);
    memory.hearings.delete(id);
    return;
  }
  const row = asRecord(await redis.hgetall(`h:${id}`)) as Partial<Row>;
  const pipe = redis.pipeline();
  if (row.m && !row.b) pipe.decrby(`hm:${row.m}`, Number(row.r ?? 0));
  pipe.zrem("hopen", id);
  pipe.del(`h:${id}`);
  await pipe.exec();
}

/**
 * Swap a finished hearing's set-aside minutes for what it really used.
 * Safe to call more than once and from several places: only the first counts.
 */
export async function settleHearing(id: string): Promise<void> {
  const now = Date.now();
  if (!redis) {
    const h = memory.hearings.get(id);
    memory.open.delete(id);
    if (!h || !h.row.m || h.row.b) return;
    h.row.b = String(now);
    const used = minutesUsed(h.row, [...h.seats.values()], now);
    memory.months.set(h.row.m, (memory.months.get(h.row.m) ?? 0) + used - Number(h.row.r ?? 0));
    return;
  }
  const first = redis.pipeline();
  first.hgetall(`h:${id}`);
  first.hgetall(`hs:${id}`);
  const [rowRaw, seatsRaw] = await first.exec();
  const row = asRecord(rowRaw) as Partial<Row>;
  if (!row.n || !row.c || !row.m || row.b) {
    await redis.zrem("hopen", id);
    return;
  }
  // Only one caller gets to settle.
  if (Number(await redis.hsetnx(`h:${id}`, "b", String(now))) !== 1) return;
  const seats = Object.values(asRecord(seatsRaw))
    .map(parseSeat)
    .filter((seat): seat is HearingSeat => seat !== null);
  const used = minutesUsed(row as Row, seats, now);
  const pipe = redis.pipeline();
  pipe.incrby(`hm:${row.m}`, used - Number(row.r ?? 0));
  pipe.zrem("hopen", id);
  await pipe.exec();
}

/** Settle hearings whose time is up, a few at a time. */
async function settleDue(): Promise<void> {
  const now = Date.now();
  let ids: string[];
  if (!redis) {
    ids = [...memory.open].filter(([, due]) => due <= now).map(([id]) => id);
  } else {
    ids = ((await redis.zrange("hopen", 0, now, { byScore: true, offset: 0, count: 20 })) as unknown[]).map(String);
  }
  for (const id of ids) await settleHearing(id);
}

/** Voice minutes spent or set aside this month, and the month's limit. For the owner's numbers page. */
export async function voiceBudget(): Promise<{ month: string; used: number; budget: number }> {
  const month = monthOf(Date.now());
  await settleDue().catch(() => {});
  const used = redis ? Number(await redis.get(`hm:${month}`)) || 0 : (memory.months.get(month) ?? 0);
  return { month, used: Math.max(0, used), budget: monthlyBudget() };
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
