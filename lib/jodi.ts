import { fnv1a, pickN, pickOne, seeded } from "./hash";
import { baseOf, displayName } from "./names";
import { poolsFor } from "./pools";

export type JodiResult = {
  a: { slug: string; display: string };
  b: { slug: string; display: string };
  /** Compatibility disaster rating, 0 to 100. Higher is worse. */
  disaster: number;
  /** 1 (rare, cute) to 5 (natural disaster). */
  tier: 1 | 2 | 3 | 4 | 5;
  title: string;
  lines: string[];
  closer: string;
  serial: string;
};

function tierOf(disaster: number): JodiResult["tier"] {
  if (disaster >= 85) return 5;
  if (disaster >= 65) return 4;
  if (disaster >= 40) return 3;
  if (disaster >= 20) return 2;
  return 1;
}

function fill(line: string, a: string, b: string): string {
  return line.replaceAll("{A}", a).replaceAll("{B}", b);
}

/**
 * The rating is the same whichever order the names are entered in. Half of
 * it comes from a hash of the pair, half from how red each name opens.
 */
export function getJodiResult(slugA: string, slugB: string): JodiResult {
  const a = { slug: slugA, display: displayName(slugA) };
  const b = { slug: slugB, display: displayName(slugB) };
  const key = [slugA, slugB].sort().join("+");
  const serial = `JD/26/${100000 + (fnv1a(`serial:${key}`) % 900000)}`;
  const rand = seeded(fnv1a(`jodi:${key}`));

  if (slugA === slugB) {
    return {
      a,
      b,
      disaster: 0,
      tier: 1,
      title: "Self-Love Era, Certified",
      lines: [
        `${a.display} texts ${a.display}. Reply time: instant.`,
        "Zero fights about where to eat.",
        "Full control of the playlist. No blend required.",
      ],
      closer: "Khud se pyaar. Zero drama. Bureau approves.",
      serial,
    };
  }

  const fromPair = 3 + (fnv1a(`rating:${key}`) % 97);
  const fromNames = (baseOf(slugA) + baseOf(slugB)) / 2;
  const disaster = Math.min(99, Math.max(1, Math.round(0.6 * fromPair + 0.4 * fromNames)));
  const tier = tierOf(disaster);

  const pools = poolsFor(slugA, slugB);
  const chaosCount = tier >= 4 ? 3 : tier === 3 ? 2 : tier === 2 ? 1 : 0;
  const picked = [
    ...pickN(pools.jodi.chaos, chaosCount, rand),
    ...pickN(pools.jodi.cute, 3 - chaosCount, rand),
  ];
  // Swap who plays A and B on alternate lines so neither name is always the villain.
  const flip = rand() < 0.5;
  const lines = picked.map((line, i) =>
    (i % 2 === 0) === flip ? fill(line, b.display, a.display) : fill(line, a.display, b.display),
  );

  const titles = pools.jodi.titles[`t${tier}` as keyof typeof pools.jodi.titles];
  const closers =
    tier >= 4 ? pools.jodi.closers.high : tier === 3 ? pools.jodi.closers.mid : pools.jodi.closers.low;

  return { a, b, disaster, tier, title: pickOne(titles, rand), lines, closer: pickOne(closers, rand), serial };
}
