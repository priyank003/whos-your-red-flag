import pools from "@/data/pools.json";

/**
 * The line pools for names outside the curated 300, and for Jodi Reports.
 *
 * `pools.shows` holds the reality-show jokes (nominations, Weekend Ka Vaar,
 * dome sessions). They are about the show formats, never about a contestant,
 * and they are mixed into the ordinary pools for everyone except the first
 * names below.
 *
 * Those are the names people will type because of a storyline that is in the
 * news. Lines are picked by a hash, so without this list a show joke could
 * land on one of them by chance and read as a jab at a real person. For these
 * names the site behaves as if the show jokes did not exist.
 */
const NO_SHOW_LINES = new Set([
  "scout", "scoutop", "tanmay", "kashvi", "kaashvi", "love", "lovegill", "lovepreet", "gill", "gullu", "salman",
  "akanksha", "akansha", "ruru", "yogesh", "sorab",
]);

const { shows } = pools;

const BASE = {
  redLines: pools.redLines,
  greenLines: pools.greenLines,
  redTitles: pools.redTitles,
  greenTitles: pools.greenTitles,
  redClosers: pools.redClosers,
  greenClosers: pools.greenClosers,
  jodi: pools.jodi,
};

const WITH_SHOWS: typeof BASE = {
  redLines: [...pools.redLines, ...shows.redLines],
  greenLines: [...pools.greenLines, ...shows.greenLines],
  redTitles: [...pools.redTitles, ...shows.redTitles],
  greenTitles: [...pools.greenTitles, ...shows.greenTitles],
  redClosers: [...pools.redClosers, ...shows.redClosers],
  greenClosers: [...pools.greenClosers, ...shows.greenClosers],
  jodi: {
    titles: {
      ...pools.jodi.titles,
      t5: [...pools.jodi.titles.t5, ...shows.jodi.t5],
      t1: [...pools.jodi.titles.t1, ...shows.jodi.t1],
    },
    chaos: [...pools.jodi.chaos, ...shows.jodi.chaos],
    cute: [...pools.jodi.cute, ...shows.jodi.cute],
    closers: { ...pools.jodi.closers, high: [...pools.jodi.closers.high, ...shows.jodi.high] },
  },
};

/** The pools to draw from for these names: show jokes included unless any name opts out. */
export function poolsFor(...slugs: string[]): typeof BASE {
  return slugs.some((slug) => NO_SHOW_LINES.has(slug)) ? BASE : WITH_SHOWS;
}
