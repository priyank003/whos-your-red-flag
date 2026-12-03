/**
 * How votes move the percentage.
 *
 * Every name starts with an opening verdict (`base`, 0 to 100). That verdict
 * counts as PRIOR phantom votes, so real votes move the number straight away
 * but one person cannot flip a name on their own.
 */
export const PRIOR = 25;

/** Names outside the curated list join the leaderboard after this many votes. */
export const MIN_VOTES_FOR_BOARD = 10;

export function livePct(base: number, red: number, green: number): number {
  return (base * PRIOR + red * 100) / (PRIOR + red + green);
}

/** Whole number shown to people. Voted names never show a smug 0 or 100. */
export function shownPct(base: number, red: number, green: number, locked = false): number {
  if (locked) return base;
  return Math.min(99, Math.max(1, Math.round(livePct(base, red, green))));
}

export type Flag = "red" | "green";

export function flagOf(pct: number): Flag {
  return pct >= 50 ? "red" : "green";
}

/** "87% red flag" or "91% green flag" from a red-flag percentage. */
export function headline(pct: number): { value: number; flag: Flag; label: string } {
  const flag = flagOf(pct);
  const value = flag === "red" ? pct : 100 - pct;
  return { value, flag, label: `${value}% ${flag} flag` };
}
