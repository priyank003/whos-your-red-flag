import { istDay, redis } from "./store";

/**
 * The site's own numbers: how many times each thing happened per day, how many
 * different visitors came, and the most recent errors. Kept in the same Redis
 * as the votes, so it costs nothing extra and nobody else sees it.
 *
 *   stat:{YYYY-MM-DD}  hash    one counter per event, by Indian calendar day
 *   uv:{YYYY-MM-DD}    hll     visitors that day (hashed network address, never the address)
 *   errs               list    the last 200 errors, newest first
 *
 * Nothing here identifies a person. Counting must never break the site, so
 * every function swallows its own failures.
 */

/** Events a browser may report. */
export const CLIENT_EVENTS = ["visit", "check", "jodi", "guess_right", "guess_wrong", "share", "rank", "game_box", "game_love"] as const;
/** Events only the server records. */
export const SERVER_EVENTS = [
  "vote_red",
  "vote_green",
  "statement",
  "hearing",
  "report",
  "error_client",
  "error_server",
] as const;
export type StatEvent = (typeof CLIENT_EVENTS)[number] | (typeof SERVER_EVENTS)[number];

const KEEP_DAYS = 400;
const MAX_ERRORS = 200;

type Memory = { days: Map<string, Map<string, number>>; visitors: Map<string, Set<string>>; errors: string[] };
const globalForStats = globalThis as unknown as { __rfbStats?: Memory };
const memory: Memory = (globalForStats.__rfbStats ??= { days: new Map(), visitors: new Map(), errors: [] });

export async function count(event: StatEvent, by = 1): Promise<void> {
  const day = istDay();
  try {
    if (!redis) {
      const counts = memory.days.get(day) ?? new Map<string, number>();
      counts.set(event, (counts.get(event) ?? 0) + by);
      memory.days.set(day, counts);
      return;
    }
    const pipe = redis.pipeline();
    pipe.hincrby(`stat:${day}`, event, by);
    pipe.expire(`stat:${day}`, KEEP_DAYS * 86400);
    await pipe.exec();
  } catch (error) {
    console.error("[stats] count failed", error);
  }
}

/** Note that this visitor came today. `id` is already a hash. */
export async function visitor(id: string): Promise<void> {
  const day = istDay();
  try {
    if (!redis) {
      const seen = memory.visitors.get(day) ?? new Set<string>();
      seen.add(id);
      memory.visitors.set(day, seen);
      return;
    }
    const pipe = redis.pipeline();
    pipe.pfadd(`uv:${day}`, id);
    pipe.expire(`uv:${day}`, KEEP_DAYS * 86400);
    await pipe.exec();
  } catch (error) {
    console.error("[stats] visitor failed", error);
  }
}

export type ErrorEntry = {
  at: string;
  where: "server" | "client";
  message: string;
  /** Path of the page or route. */
  path?: string;
  detail?: string;
};

/** Keep an error where it can be read later. Vercel's own logs are only kept for a short time. */
export async function logError(entry: ErrorEntry): Promise<void> {
  const line = JSON.stringify(entry);
  try {
    if (!redis) {
      memory.errors.unshift(line);
      memory.errors.length = Math.min(memory.errors.length, MAX_ERRORS);
      return;
    }
    const pipe = redis.pipeline();
    pipe.lpush("errs", line);
    pipe.ltrim("errs", 0, MAX_ERRORS - 1);
    await pipe.exec();
  } catch (error) {
    console.error("[stats] logError failed", error);
  }
}

/** A hash reply arrives as a flat list or as an object, depending on the client's settings. */
function toCounts(reply: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (Array.isArray(reply)) {
    for (let i = 0; i + 1 < reply.length; i += 2) out[String(reply[i])] = Number(reply[i + 1]) || 0;
  } else if (reply && typeof reply === "object") {
    for (const [key, value] of Object.entries(reply)) out[key] = Number(value) || 0;
  }
  return out;
}

export type DayStats = { day: string; visitors: number; counts: Record<string, number> };

export async function getStats(days: number): Promise<{ days: DayStats[]; errors: ErrorEntry[] }> {
  const names = Array.from({ length: days }, (_, i) => istDay(Date.now() - i * 86400_000));
  const parse = (lines: string[]): ErrorEntry[] =>
    lines.flatMap((line) => {
      try {
        return [JSON.parse(line) as ErrorEntry];
      } catch {
        return [];
      }
    });

  if (!redis) {
    return {
      days: names.map((day) => ({
        day,
        visitors: memory.visitors.get(day)?.size ?? 0,
        counts: Object.fromEntries(memory.days.get(day) ?? []),
      })),
      errors: parse(memory.errors.slice(0, 50)),
    };
  }

  const pipe = redis.pipeline();
  for (const day of names) {
    pipe.hgetall(`stat:${day}`);
    pipe.pfcount(`uv:${day}`);
  }
  pipe.lrange("errs", 0, 49);
  const replies = await pipe.exec();
  return {
    days: names.map((day, i) => ({
      day,
      counts: toCounts(replies[i * 2]),
      visitors: Number(replies[i * 2 + 1]) || 0,
    })),
    errors: parse(((replies[names.length * 2] as unknown[]) ?? []).map(String)),
  };
}
