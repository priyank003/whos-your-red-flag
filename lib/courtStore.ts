import type { CourtResponse, CourtSide, Statement } from "./court";
import { istDay, memoryLimit, redis } from "./store";

/**
 * Storage for the courtroom: statements filed for or against a name.
 *
 * Keys:
 *   ct:{name}        list   statements as JSON, newest first, capped
 *   cu:{name}        hash   statement id -> times sustained
 *   cs:{name}:{id}   set    devices that sustained it (one each)
 *   cr:{name}:{id}   set    devices that reported it
 *   cx:{name}        set    hidden statement ids (auto after enough reports, or by hand)
 *   court:{date}     zset   name -> statements filed today (IST)
 *   court:closed     string if this key exists the court is shut site-wide
 *
 * Like the vote store, everything falls back to memory when Redis is not
 * configured, so the feature works locally with no setup.
 */

const MAX_STORED = 300;
const MAX_SHOWN_PER_SIDE = 40;
/** A statement disappears for everyone once this many different devices report it. */
const REPORTS_TO_HIDE = 3;

const STATEMENTS_PER_10_MIN = 8;
const STATEMENTS_PER_NAME_PER_HOUR = 4;
const SUSTAINS_PER_MINUTE = 60;
const STATEMENT_REPORTS_PER_HOUR = 10;

const DAY_TTL_SECONDS = 2 * 24 * 3600;
const REACTION_TTL_SECONDS = 180 * 24 * 3600;

type Stored = { id: string; s: "r" | "g"; t: string; by: string; at: number };

export type FileOutcome = { status: "ok"; statement: Statement } | { status: "limited" | "closed" };
export type SustainOutcome = { status: "ok" | "duplicate"; ups: number } | { status: "limited" | "missing" };
export type ReportOutcome = { status: "ok" | "limited" | "missing" };

function closedByEnv(): boolean {
  return process.env.COURT_CLOSED === "1";
}

function toStatement(stored: Stored, ups: number): Statement {
  return { id: stored.id, side: stored.s === "r" ? "red" : "green", text: stored.t, by: stored.by, at: stored.at, ups };
}

function parse(raw: string): Stored | null {
  try {
    const value = JSON.parse(raw) as Stored;
    return typeof value.id === "string" && typeof value.t === "string" && (value.s === "r" || value.s === "g")
      ? value
      : null;
  } catch {
    return null;
  }
}

/** Most sustained first, then newest. */
function arrange(all: Statement[]): CourtResponse {
  const sorted = [...all].sort((a, b) => b.ups - a.ups || b.at - a.at);
  const red = sorted.filter((s) => s.side === "red");
  const green = sorted.filter((s) => s.side === "green");
  return {
    open: true,
    red: red.slice(0, MAX_SHOWN_PER_SIDE),
    green: green.slice(0, MAX_SHOWN_PER_SIDE),
    counts: { red: red.length, green: green.length },
  };
}

const CLOSED: CourtResponse = { open: false, red: [], green: [], counts: { red: 0, green: 0 } };

// ---------------------------------------------------------------------------
// In-memory fallback
// ---------------------------------------------------------------------------

type Docket = {
  list: Stored[];
  ups: Map<string, number>;
  hidden: Set<string>;
  sustainers: Map<string, Set<string>>;
  reporters: Map<string, Set<string>>;
};
type CourtMemory = { dockets: Map<string, Docket>; today: Map<string, Map<string, number>> };

const globalForCourt = globalThis as unknown as { __rfbCourt?: CourtMemory };
const memory: CourtMemory = (globalForCourt.__rfbCourt ??= { dockets: new Map(), today: new Map() });

function docket(slug: string): Docket {
  let d = memory.dockets.get(slug);
  if (!d) {
    d = { list: [], ups: new Map(), hidden: new Set(), sustainers: new Map(), reporters: new Map() };
    memory.dockets.set(slug, d);
  }
  return d;
}

// ---------------------------------------------------------------------------
// Redis scripts: one round trip per action
// ---------------------------------------------------------------------------

const FIND = `
local function find(key, id)
  local needle = '"id":"' .. id .. '"'
  for _, v in ipairs(redis.call('LRANGE', key, 0, -1)) do
    if string.find(v, needle, 1, true) then return v end
  end
  return nil
end
`;

const READ_SCRIPT = `
if redis.call('EXISTS', KEYS[1]) == 1 then return {0} end
return {1, redis.call('LRANGE', KEYS[2], 0, -1), redis.call('HGETALL', KEYS[3]), redis.call('SMEMBERS', KEYS[4])}
`;

const FILE_SCRIPT = `
if redis.call('EXISTS', KEYS[1]) == 1 then return -2 end
local n = redis.call('INCR', KEYS[2])
if n == 1 then redis.call('EXPIRE', KEYS[2], 600) end
if n > tonumber(ARGV[3]) then return -1 end
local m = redis.call('INCR', KEYS[3])
if m == 1 then redis.call('EXPIRE', KEYS[3], 3600) end
if m > tonumber(ARGV[4]) then return -1 end
redis.call('LPUSH', KEYS[4], ARGV[1])
redis.call('LTRIM', KEYS[4], 0, tonumber(ARGV[5]) - 1)
redis.call('ZINCRBY', KEYS[5], 1, ARGV[2])
redis.call('EXPIRE', KEYS[5], tonumber(ARGV[6]))
return 1
`;

const SUSTAIN_SCRIPT = `${FIND}
local n = redis.call('INCR', KEYS[1])
if n == 1 then redis.call('EXPIRE', KEYS[1], 60) end
if n > tonumber(ARGV[3]) then return {-1, 0} end
if not find(KEYS[2], ARGV[1]) then return {-2, 0} end
if redis.call('SADD', KEYS[3], ARGV[2]) == 0 then
  return {0, tonumber(redis.call('HGET', KEYS[4], ARGV[1])) or 0}
end
redis.call('EXPIRE', KEYS[3], tonumber(ARGV[4]))
return {1, redis.call('HINCRBY', KEYS[4], ARGV[1], 1)}
`;

const REPORT_SCRIPT = `${FIND}
local n = redis.call('INCR', KEYS[1])
if n == 1 then redis.call('EXPIRE', KEYS[1], 3600) end
if n > tonumber(ARGV[3]) then return {-1, 0, ''} end
local found = find(KEYS[2], ARGV[1])
if not found then return {-2, 0, ''} end
local first = redis.call('SADD', KEYS[3], ARGV[2])
redis.call('EXPIRE', KEYS[3], tonumber(ARGV[5]))
local count = redis.call('SCARD', KEYS[3])
if count >= tonumber(ARGV[4]) then redis.call('SADD', KEYS[4], ARGV[1]) end
return {first, count, found}
`;

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export async function getCourt(slug: string): Promise<CourtResponse> {
  if (closedByEnv()) return CLOSED;
  if (!redis) {
    const d = docket(slug);
    return arrange(d.list.filter((s) => !d.hidden.has(s.id)).map((s) => toStatement(s, d.ups.get(s.id) ?? 0)));
  }
  const out = (await redis.eval(READ_SCRIPT, ["court:closed", `ct:${slug}`, `cu:${slug}`, `cx:${slug}`], [])) as [
    number | string,
    string[]?,
    string[]?,
    string[]?,
  ];
  if (Number(out[0]) !== 1) return CLOSED;
  const ups = new Map<string, number>();
  const flat = out[2] ?? [];
  for (let i = 0; i + 1 < flat.length; i += 2) ups.set(String(flat[i]), Number(flat[i + 1]) || 0);
  const hidden = new Set((out[3] ?? []).map(String));
  const all: Statement[] = [];
  for (const raw of out[1] ?? []) {
    const stored = parse(String(raw));
    if (stored && !hidden.has(stored.id)) all.push(toStatement(stored, ups.get(stored.id) ?? 0));
  }
  return arrange(all);
}

export async function fileStatement(
  slug: string,
  side: CourtSide,
  text: string,
  by: string,
  ipHash: string,
): Promise<FileOutcome> {
  if (closedByEnv()) return { status: "closed" };
  const stored: Stored = {
    id: crypto.randomUUID().replaceAll("-", "").slice(0, 10),
    s: side === "red" ? "r" : "g",
    t: text,
    by,
    at: Math.floor(Date.now() / 1000),
  };
  const day = istDay();

  if (!redis) {
    if (
      !memoryLimit(`ct:${ipHash}`, STATEMENTS_PER_10_MIN, 600) ||
      !memoryLimit(`ctn:${ipHash}:${slug}`, STATEMENTS_PER_NAME_PER_HOUR, 3600)
    ) {
      return { status: "limited" };
    }
    const d = docket(slug);
    d.list.unshift(stored);
    d.list.length = Math.min(d.list.length, MAX_STORED);
    const today = memory.today.get(day) ?? new Map<string, number>();
    today.set(slug, (today.get(slug) ?? 0) + 1);
    memory.today.set(day, today);
    return { status: "ok", statement: toStatement(stored, 0) };
  }

  const code = Number(
    await redis.eval(
      FILE_SCRIPT,
      ["court:closed", `rl:ct:${ipHash}`, `rl:ctn:${ipHash}:${slug}`, `ct:${slug}`, `court:${day}`],
      [
        JSON.stringify(stored),
        slug,
        String(STATEMENTS_PER_10_MIN),
        String(STATEMENTS_PER_NAME_PER_HOUR),
        String(MAX_STORED),
        String(DAY_TTL_SECONDS),
      ],
    ),
  );
  if (code === 1) return { status: "ok", statement: toStatement(stored, 0) };
  return { status: code === -2 ? "closed" : "limited" };
}

export async function sustainStatement(
  slug: string,
  id: string,
  device: string,
  ipHash: string,
): Promise<SustainOutcome> {
  if (!redis) {
    if (!memoryLimit(`cu:${ipHash}`, SUSTAINS_PER_MINUTE, 60)) return { status: "limited" };
    const d = docket(slug);
    if (!d.list.some((s) => s.id === id)) return { status: "missing" };
    const who = d.sustainers.get(id) ?? new Set<string>();
    d.sustainers.set(id, who);
    if (who.has(device)) return { status: "duplicate", ups: d.ups.get(id) ?? 0 };
    who.add(device);
    d.ups.set(id, (d.ups.get(id) ?? 0) + 1);
    return { status: "ok", ups: d.ups.get(id)! };
  }
  const out = (await redis.eval(
    SUSTAIN_SCRIPT,
    [`rl:cu:${ipHash}`, `ct:${slug}`, `cs:${slug}:${id}`, `cu:${slug}`],
    [id, device, String(SUSTAINS_PER_MINUTE), String(REACTION_TTL_SECONDS)],
  )) as (number | string)[];
  const code = Number(out[0]);
  if (code === -1) return { status: "limited" };
  if (code === -2) return { status: "missing" };
  return { status: code === 1 ? "ok" : "duplicate", ups: Number(out[1]) || 0 };
}

/**
 * Report a statement. The first report of each statement is added to the
 * `reports` list for the owner to read; after REPORTS_TO_HIDE different
 * devices it is hidden from everyone.
 */
export async function reportStatement(
  slug: string,
  id: string,
  device: string,
  ipHash: string,
): Promise<ReportOutcome> {
  const entry = (statement: string) =>
    JSON.stringify({ name: slug, reason: "statement", details: statement, at: new Date().toISOString() });

  if (!redis) {
    if (!memoryLimit(`cr:${ipHash}`, STATEMENT_REPORTS_PER_HOUR, 3600)) return { status: "limited" };
    const d = docket(slug);
    const found = d.list.find((s) => s.id === id);
    if (!found) return { status: "missing" };
    const who = d.reporters.get(id) ?? new Set<string>();
    d.reporters.set(id, who);
    if (who.size === 0) console.log("[report]", entry(JSON.stringify(found)));
    who.add(device);
    if (who.size >= REPORTS_TO_HIDE) d.hidden.add(id);
    return { status: "ok" };
  }

  const out = (await redis.eval(
    REPORT_SCRIPT,
    [`rl:cr:${ipHash}`, `ct:${slug}`, `cr:${slug}:${id}`, `cx:${slug}`],
    [id, device, String(STATEMENT_REPORTS_PER_HOUR), String(REPORTS_TO_HIDE), String(REACTION_TTL_SECONDS)],
  )) as (number | string)[];
  const code = Number(out[0]);
  if (code === -1) return { status: "limited" };
  if (code === -2) return { status: "missing" };
  if (code === 1 && Number(out[1]) === 1) {
    const pipe = redis.pipeline();
    pipe.lpush("reports", entry(String(out[2])));
    pipe.ltrim("reports", 0, 999);
    await pipe.exec();
  }
  return { status: "ok" };
}

/** The name with the most statements filed today, for the leaderboard page. */
export async function getTrial(): Promise<{ slug: string; count: number } | null> {
  if (closedByEnv()) return null;
  const day = istDay();
  if (!redis) {
    let best: { slug: string; count: number } | null = null;
    for (const [slug, count] of memory.today.get(day) ?? []) {
      if (!best || count > best.count) best = { slug, count };
    }
    return best;
  }
  const pipe = redis.pipeline();
  pipe.zrange(`court:${day}`, 0, 4, { rev: true, withScores: true });
  pipe.smembers("hidden");
  pipe.exists("court:closed");
  const [top, hiddenRaw, closed] = await pipe.exec();
  if (Number(closed) === 1) return null;
  const hidden = new Set(((hiddenRaw as string[]) ?? []).map(String));
  const flat = (top as string[]) ?? [];
  for (let i = 0; i + 1 < flat.length; i += 2) {
    const slug = String(flat[i]);
    if (!hidden.has(slug)) return { slug, count: Number(flat[i + 1]) || 0 };
  }
  return null;
}
