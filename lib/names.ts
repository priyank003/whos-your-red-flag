import namesJson from "@/data/names.json";
import { fnv1a, pickN, pickOne, seeded } from "./hash";
import { poolsFor } from "./pools";
import type { Pronoun } from "./share";
import { SPECIALS } from "./specials";

/** One entry in data/names.json. */
export type NameEntry = {
  name: string;
  /** Pronoun used in "vote to save her": m, f or n. */
  p: Pronoun;
  /** Optional fixed opening verdict. Otherwise it comes from a hash of the name. */
  base?: number;
  rt: string;
  r: string[];
  gt: string;
  g: string[];
};

export type Side = { title: string; lines: string[]; closer: string };

export type NameResult = {
  slug: string;
  display: string;
  /** Opening red-flag percentage before any votes. */
  base: number;
  pronoun: Pronoun;
  /** True for the hand-written names in data/names.json. */
  curated: boolean;
  /** True for easter eggs: fixed verdict, voting off. */
  locked: boolean;
  serial: string;
  red: Side;
  green: Side;
};

const ENTRIES = namesJson as NameEntry[];
const BY_SLUG = new Map(ENTRIES.map((e) => [e.name.toLowerCase(), e]));

export const CURATED_SLUGS: string[] = [...BY_SLUG.keys()];

export function isCurated(slug: string): boolean {
  return BY_SLUG.has(slug);
}

/**
 * Opening verdict for a name with no fixed base. It depends only on the
 * letters of the name, so it cannot know or care what kind of name it is.
 * About 58% of names open red (55 to 96), the rest open green (6 to 44).
 */
export function baseFromHash(slug: string): number {
  const u = (fnv1a(`side:${slug}`) % 1000) / 1000;
  const v = (fnv1a(`level:${slug}`) % 1000) / 1000;
  return u < 0.58 ? 55 + Math.floor(v * 42) : 6 + Math.floor(v * 39);
}

export function displayName(slug: string): string {
  const entry = BY_SLUG.get(slug);
  if (entry) return entry.name;
  const special = SPECIALS[slug];
  if (special) return special.display;
  return slug.charAt(0).toUpperCase() + slug.slice(1);
}

export function baseOf(slug: string): number {
  const special = SPECIALS[slug];
  if (special) return special.pct;
  return BY_SLUG.get(slug)?.base ?? baseFromHash(slug);
}

function serialOf(slug: string): string {
  return `RFB/26/${100000 + (fnv1a(`serial:${slug}`) % 900000)}`;
}

/** Everything needed to draw a certificate for an already validated slug. */
export function getNameResult(slug: string): NameResult {
  const rand = seeded(fnv1a(`lines:${slug}`));
  const special = SPECIALS[slug];

  if (special) {
    const side: Side = { title: special.title, lines: special.lines, closer: special.closer };
    return {
      slug,
      display: special.display,
      base: special.pct,
      pronoun: "n",
      curated: false,
      locked: true,
      serial: serialOf(slug),
      red: side,
      green: side,
    };
  }

  const entry = BY_SLUG.get(slug);
  const pools = poolsFor(slug);
  const redCloser = pickOne(pools.redClosers, rand);
  const greenCloser = pickOne(pools.greenClosers, rand);

  if (entry) {
    return {
      slug,
      display: entry.name,
      base: entry.base ?? baseFromHash(slug),
      pronoun: entry.p,
      curated: true,
      locked: false,
      serial: serialOf(slug),
      red: { title: entry.rt, lines: entry.r, closer: redCloser },
      green: { title: entry.gt, lines: entry.g, closer: greenCloser },
    };
  }

  return {
    slug,
    display: displayName(slug),
    base: baseFromHash(slug),
    pronoun: "n",
    curated: false,
    locked: false,
    serial: serialOf(slug),
    red: {
      title: pickOne(pools.redTitles, rand),
      lines: pickN(pools.redLines, 4, rand),
      closer: redCloser,
    },
    green: {
      title: pickOne(pools.greenTitles, rand),
      lines: pickN(pools.greenLines, 3, rand),
      closer: greenCloser,
    },
  };
}
