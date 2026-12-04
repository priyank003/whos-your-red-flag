import { Redis } from "@upstash/redis";
import { fnv1a } from "./hash";
import { baseOf, CURATED_SLUGS, isCurated } from "./names";
import { livePct, MIN_VOTES_FOR_BOARD, PRIOR } from "./score";

/**
 * Vote storage.
 *
 * With Upstash credentials set, everything lives in Redis. Without them (local
 * development) an in-memory copy with the same behaviour is used, so the site
 * runs with zero setup. The in-memory copy resets when the server restarts.
 *
 * Keys:
 *   v:{name}          hash   r, g                     all-time votes
 *   dev:{device}      set    names this device voted  one vote per device per name
 *   lb                zset   name -> red-flag %       leaderboards
 *   day:{date}        hash   {name}:r, {name}:g       today's votes (IST)
 *   fight:{date}      zset   name -> fight score      most fought-over today
 *   hidden            set    names kept off the leaderboard (add by hand)
 *   reports           list   reported roasts and statements, newest first
 *   ct:* cu:* cx:* cs:* cr:* court:*   the courtroom, see lib/courtStore.ts
 *   rl:*              string rate-limit counters
 */

const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

export const hasRedis = Boolean(url && token);

// Names are stored as plain strings. Automatic JSON parsing would turn a name
// like "true" or "null" into something else.
export const redis = hasRedis ? new Redis({ url: url!, token: token!, automaticDeserialization: false }) : null;

/** Bump this if you change opening percentages in data/names.json. */
const SEED_VERSION = "v1";
const LB = `lb:${SEED_VERSION}`;

const IP_VOTES_PER_MINUTE = 40;
const IP_VOTES_PER_NAME_PER_HOUR = 30;
const REPORTS_PER_HOUR = 5;
const DEVICE_TTL_SECONDS = 180 * 24 * 3600;
const DAY_TTL_SECONDS = 2 * 24 * 3600;

export type Counts = { red: number; green: number };
export type VoteOutcome = Counts & { status: "ok" | "duplicate" | "limited" };
export type BoardRow = { slug: string; pct: number };
export type Board = {
  red: BoardRow[];
  green: BoardRow[];
  /** Name with the most evenly split votes today, if anyone has fought yet. */
  fight: (Counts & { slug: string; pct: number }) | null;
  /** Suggested name to start a fight over when nobody has yet. */
  starter: string;
};

/** Calendar date in India, which is where "today" happens for this site. */
export function istDay(now: number = Date.now()): string {
  return new Date(now + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
}

function fightScore(red: number, green: number): number {
  return Math.min(red, green) * 1000 + red + green;
}

function starterFor(day: string): string {
  if (CURATED_SLUGS.length === 0) return "aryan";
  return CURATED_SLUGS[fnv1a(`starter:${day}`) % CURATED_SLUGS.length];
}

// One round trip per vote: rate limits, the one-vote check, the counters and
// both leaderboards are updated together so they cannot drift apart.
const VOTE_SCRIPT = `
local n = redis.call('INCR', KEYS[1])
if n == 1 then redis.call('EXPIRE', KEYS[1], 60) end
if n > tonumber(ARGV[5]) then return {-1, 0, 0} end
local m = redis.call('INCR', KEYS[2])
if m == 1 then redis.call('EXPIRE', KEYS[2], 3600) end
if m > tonumber(ARGV[6]) then return {-1, 0, 0} end

if redis.call('SADD', KEYS[3], ARGV[1]) == 0 then
  local cur = redis.call('HMGET', KEYS[4], 'r', 'g')
  return {0, tonumber(cur[1]) or 0, tonumber(cur[2]) or 0}
end
redis.call('EXPIRE', KEYS[3], tonumber(ARGV[9]))

redis.call('HINCRBY', KEYS[4], ARGV[2], 1)
local cur = redis.call('HMGET', KEYS[4], 'r', 'g')
local r = tonumber(cur[1]) or 0
local g = tonumber(cur[2]) or 0
local prior = tonumber(ARGV[7])
if ARGV[4] == '1' or (r + g) >= tonumber(ARGV[8]) then
  local pct = (tonumber(ARGV[3]) * prior + r * 100) / (prior + r + g)
  redis.call('ZADD', KEYS[5], tostring(pct), ARGV[1])
end

redis.call('HINCRBY', KEYS[6], ARGV[1] .. ':' .. ARGV[2], 1)
local day = redis.call('HMGET', KEYS[6], ARGV[1] .. ':r', ARGV[1] .. ':g')
local dr = tonumber(day[1]) or 0
local dg = tonumber(day[2]) or 0
redis.call('ZADD', KEYS[7], math.min(dr, dg) * 1000 + dr + dg, ARGV[1])
redis.call('EXPIRE', KEYS[6], tonumber(ARGV[10]))
redis.call('EXPIRE', KEYS[7], tonumber(ARGV[10]))
return {1, r, g}
`;

// ---------------------------------------------------------------------------
// In-memory fallback
// ---------------------------------------------------------------------------

type Memory = {
  votes: Map<string, Counts>;
  devices: Map<string, Set<string>>;
  day: Map<string, Map<string, Counts>>;
  limits: Map<string, { count: number; resetAt: number }>;
  reports: string[];
};

const globalForStore = globalThis as unknown as { __rfbMemory?: Memory };
const memory: Memory = (globalForStore.__rfbMemory ??= {
  votes: new Map(),
  devices: new Map(),
  day: new Map(),
  limits: new Map(),
  reports: [],
});

export function memoryLimit(key: string, limit: number, windowSeconds: number): boolean {
  const now = Date.now();
  const entry = memory.limits.get(key);
  if (!entry || entry.resetAt < now) {
    memory.limits.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
    return true;
  }
  entry.count += 1;
  return entry.count <= limit;
}

function memoryVote(slug: string, side: "r" | "g", device: string, ipHash: string): VoteOutcome {
  if (
    !memoryLimit(`ip:${ipHash}`, IP_VOTES_PER_MINUTE, 60) ||
    !memoryLimit(`ipn:${ipHash}:${slug}`, IP_VOTES_PER_NAME_PER_HOUR, 3600)
  ) {
    return { status: "limited", red: 0, green: 0 };
  }
  const counts = memory.votes.get(slug) ?? { red: 0, green: 0 };
  const seen = memory.devices.get(device) ?? new Set<string>();
  if (seen.has(slug)) return { status: "duplicate", ...counts };
  seen.add(slug);
  memory.devices.set(device, seen);

  if (side === "r") counts.red += 1;
  else counts.green += 1;
  memory.votes.set(slug, counts);

  const day = istDay();
  const today = memory.day.get(day) ?? new Map<string, Counts>();
  const t = today.get(slug) ?? { red: 0, green: 0 };
  if (side === "r") t.red += 1;
  else t.green += 1;
  today.set(slug, t);
  memory.day.set(day, today);

  return { status: "ok", ...counts };
}

/** Every name on the board and its current percentage. */
function memoryRows(): Map<string, number> {
  const rows = new Map<string, number>();
  for (const slug of CURATED_SLUGS) rows.set(slug, baseOf(slug));
  for (const [slug, c] of memory.votes) {
    if (isCurated(slug) || c.red + c.green >= MIN_VOTES_FOR_BOARD) {
      rows.set(slug, livePct(baseOf(slug), c.red, c.green));
    }
  }
  return rows;
}

function memoryBoard(): Board {
  const rows = memoryRows();
  const sorted = [...rows].map(([slug, pct]) => ({ slug, pct })).sort((a, b) => b.pct - a.pct);
  const day = istDay();
  let fight: Board["fight"] = null;
  let best = 0;
  for (const [slug, c] of memory.day.get(day) ?? []) {
    const score = fightScore(c.red, c.green);
    if (score >= 1000 && score > best) {
      best = score;
      const all = memory.votes.get(slug) ?? c;
      fight = { slug, red: c.red, green: c.green, pct: livePct(baseOf(slug), all.red, all.green) };
    }
  }
  return {
    red: sorted.filter((r) => r.pct >= 50).slice(0, 10),
    green: sorted.filter((r) => r.pct < 50).reverse().slice(0, 10),
    fight,
    starter: starterFor(day),
  };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * HMGET for two fields. With automatic parsing off the client hands back the
 * raw reply, a two-item array with null for a missing field.
 */
function pair(reply: unknown): [number, number] {
  const items = Array.isArray(reply) ? reply : [];
  return [Number(items[0] ?? 0) || 0, Number(items[1] ?? 0) || 0];
}

export async function getVotes(slug: string): Promise<Counts> {
  if (!redis) return memory.votes.get(slug) ?? { red: 0, green: 0 };
  const [red, green] = pair(await redis.hmget(`v:${slug}`, "r", "g"));
  return { red, green };
}

export async function castVote(
  slug: string,
  side: "r" | "g",
  device: string,
  ipHash: string,
): Promise<VoteOutcome> {
  if (!redis) return memoryVote(slug, side, device, ipHash);
  const day = istDay();
  const out = (await redis.eval(
    VOTE_SCRIPT,
    [
      `rl:ip:${ipHash}`,
      `rl:ipn:${ipHash}:${slug}`,
      `dev:${device}`,
      `v:${slug}`,
      LB,
      `day:${day}`,
      `fight:${day}`,
    ],
    [
      slug,
      side,
      String(baseOf(slug)),
      isCurated(slug) ? "1" : "0",
      String(IP_VOTES_PER_MINUTE),
      String(IP_VOTES_PER_NAME_PER_HOUR),
      String(PRIOR),
      String(MIN_VOTES_FOR_BOARD),
      String(DEVICE_TTL_SECONDS),
      String(DAY_TTL_SECONDS),
    ],
  )) as (number | string)[];
  const code = Number(out[0]);
  const counts = { red: Number(out[1]) || 0, green: Number(out[2]) || 0 };
  return { status: code === 1 ? "ok" : code === 0 ? "duplicate" : "limited", ...counts };
}

let seeded = false;

/** Put the curated names on the leaderboard once, at their opening verdicts. */
async function ensureSeeded(r: Redis): Promise<void> {
  if (seeded || CURATED_SLUGS.length === 0) return;
  const first = await r.set(`${LB}:seeded`, "1", { nx: true });
  if (first) {
    const members = CURATED_SLUGS.map((slug) => ({ score: baseOf(slug), member: slug }));
    await r.zadd(LB, { nx: true }, members[0], ...members.slice(1));
  }
  seeded = true;
}

function rowsFrom(flat: unknown): BoardRow[] {
  const items = (flat as string[]) ?? [];
  const rows: BoardRow[] = [];
  for (let i = 0; i + 1 < items.length; i += 2) {
    rows.push({ slug: String(items[i]), pct: Number(items[i + 1]) });
  }
  return rows;
}

export async function getBoard(): Promise<Board> {
  if (!redis) return memoryBoard();
  await ensureSeeded(redis);
  const day = istDay();

  const pipe = redis.pipeline();
  pipe.zrange(LB, 0, 19, { rev: true, withScores: true });
  pipe.zrange(LB, 0, 19, { withScores: true });
  pipe.zrange(`fight:${day}`, 0, 0, { rev: true, withScores: true });
  pipe.smembers("hidden");
  const [top, bottom, fightRaw, hiddenRaw] = await pipe.exec();

  const hidden = new Set((hiddenRaw as string[]) ?? []);
  const visible = (rows: BoardRow[]) => rows.filter((r) => !hidden.has(r.slug));
  const red = visible(rowsFrom(top)).filter((r) => r.pct >= 50).slice(0, 10);
  const green = visible(rowsFrom(bottom)).filter((r) => r.pct < 50).slice(0, 10);

  let fight: Board["fight"] = null;
  const [leader] = rowsFrom(fightRaw);
  if (leader && leader.pct >= 1000 && !hidden.has(leader.slug)) {
    const p2 = redis.pipeline();
    p2.hmget(`day:${day}`, `${leader.slug}:r`, `${leader.slug}:g`);
    p2.hmget(`v:${leader.slug}`, "r", "g");
    const [today, all] = await p2.exec();
    const [red, green] = pair(today);
    const [allRed, allGreen] = pair(all);
    fight = { slug: leader.slug, red, green, pct: livePct(baseOf(leader.slug), allRed, allGreen) };
  }

  return { red, green, fight, starter: starterFor(day) };
}

export type Rank = {
  /** Red-flag percentage right now, unrounded. */
  pct: number;
  /** False for a name outside the curated list that has too few votes to be on the board. */
  listed: boolean;
  /** Votes cast so far. */
  votes: number;
  /** Place among red flags if the name is red, among green flags if green. 1 is the top. */
  rank: number;
  /** How many names are on that side of the board, this one included. */
  of: number;
};

/**
 * Where one name stands. A name on the board gets the place the board itself
 * would show it in. A name that is not on the board yet gets the place it
 * would take if it joined now. Returns null for a name the owner has hidden.
 */
export async function getRank(slug: string): Promise<Rank | null> {
  const base = baseOf(slug);
  if (!redis) {
    const rows = memoryRows();
    const c = memory.votes.get(slug) ?? { red: 0, green: 0 };
    const listed = rows.has(slug);
    const pct = rows.get(slug) ?? livePct(base, c.red, c.green);
    const red = pct >= 50;
    // The same order memoryBoard() uses.
    const sorted = [...rows].map(([name, p]) => ({ name, p })).sort((a, b) => b.p - a.p);
    const side = red ? sorted.filter((r) => r.p >= 50) : sorted.filter((r) => r.p < 50).reverse();
    const place = listed
      ? side.findIndex((r) => r.name === slug)
      : side.filter((r) => (red ? r.p > pct : r.p < pct)).length;
    return { pct, listed, votes: c.red + c.green, rank: place + 1, of: side.length + (listed ? 0 : 1) };
  }

  await ensureSeeded(redis);
  const first = redis.pipeline();
  first.zscore(LB, slug);
  first.hmget(`v:${slug}`, "r", "g");
  first.sismember("hidden", slug);
  const [scoreRaw, votesRaw, hiddenRaw] = await first.exec();
  if (Number(hiddenRaw) === 1) return null;
  const [r, g] = pair(votesRaw);
  const listed = scoreRaw !== null && scoreRaw !== undefined;
  const pct = listed ? Number(scoreRaw) : livePct(base, r, g);
  const red = pct >= 50;

  const second = redis.pipeline();
  if (listed) {
    // Everything above a red name is red, and everything below a green name is green.
    if (red) second.zrevrank(LB, slug);
    else second.zrank(LB, slug);
  } else if (red) {
    second.zcount(LB, `(${pct}`, "+inf");
  } else {
    second.zcount(LB, "-inf", `(${pct}`);
  }
  if (red) second.zcount(LB, 50, "+inf");
  else second.zcount(LB, "-inf", "(50");
  const [ahead, side] = await second.exec();
  return { pct, listed, votes: r + g, rank: Number(ahead) + 1, of: Number(side) + (listed ? 0 : 1) };
}

export type Report = { name: string; reason: string; details: string; at: string };

/** Returns false when this address has sent too many reports recently. */
export async function saveReport(report: Report, ipHash: string): Promise<boolean> {
  const payload = JSON.stringify(report);
  if (!redis) {
    if (!memoryLimit(`rep:${ipHash}`, REPORTS_PER_HOUR, 3600)) return false;
    memory.reports.unshift(payload);
    console.log("[report]", payload);
    return true;
  }
  const key = `rl:rep:${ipHash}`;
  const count = await redis.incr(key);
  if (count === 1) await redis.expire(key, 3600);
  if (count > REPORTS_PER_HOUR) return false;
  const pipe = redis.pipeline();
  pipe.lpush("reports", payload);
  pipe.ltrim("reports", 0, 999);
  await pipe.exec();
  return true;
}
