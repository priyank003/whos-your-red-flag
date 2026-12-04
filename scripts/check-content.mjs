// Checks data/names.json and data/pools.json against the content rules.
// Run with: npm run check:content
import { readFileSync } from "node:fs";

const names = JSON.parse(readFileSync(new URL("../data/names.json", import.meta.url), "utf8"));
const pools = JSON.parse(readFileSync(new URL("../data/pools.json", import.meta.url), "utf8"));

// Whole words that suggest a line has wandered off dating and texting
// behaviour into religion, community, region, looks, money or anything not
// family-friendly. A match is a prompt to reread the line, not proof.
const BANNED = [
  "hindu", "muslim", "sikh", "christian", "jain", "buddhist", "parsi", "brahmin", "dalit", "caste", "jaat", "rajput",
  "temple", "mandir", "masjid", "mosque", "church", "gurdwara", "namaz", "puja", "pooja", "prayer", "god", "bhagwan",
  "allah", "diwali", "holi", "eid", "navratri", "garba", "rakhi", "karva", "christmas", "ramzan", "ramadan",
  "punjabi", "gujarati", "bengali", "tamil", "telugu", "marathi", "bihari", "malayali", "kannada", "south indian",
  "north indian", "delhi", "mumbai", "bangalore", "bengaluru", "kolkata", "chennai", "hyderabad", "pune", "gurgaon",
  "accent", "hindi medium", "english medium", "fair skin", "dark skin", "dusky", "skin", "fat", "thin", "skinny",
  "short guy", "short girl", "tall", "height", "weight", "ugly", "bald", "rich", "poor", "salary", "package", "lpa",
  "broke", "middle class", "iphone", "veg", "nonveg", "beef", "pork", "alcohol", "beer", "drunk", "vodka", "whisky",
  "weed", "smoke", "smoking", "cigarette", "hookah", "sex", "nude", "nudes", "cheat", "cheating", "cheated",
  "depressed", "depression", "anxiety", "therapy", "gold digger", "simp", "pick me", "slut", "toxic", "abuse",
  "abusive",
];
const BANNED_RE = BANNED.map((word) => [word, new RegExp(`\\b${word}\\b`, "i")]);
const PRONOUN = /\b(he|she|his|her|him|hers|himself|herself)\b/i;

let problems = 0;
const warn = (...a) => {
  problems++;
  console.log(" -", ...a);
};
const seenLines = new Map();
const seenNames = new Set();
const seenTitles = new Map();

function checkBanned(owner, text) {
  for (const [word, re] of BANNED_RE) if (re.test(text)) warn(`banned "${word}"`, owner, text);
}

function checkLine(owner, line, max = 75) {
  if (typeof line !== "string" || line.length < 12 || line.length > max) warn("length", owner, JSON.stringify(line));
  checkBanned(owner, line);
  if (PRONOUN.test(line)) warn("pronoun", owner, line);
  if (/[^\x20-\x7e]/.test(line)) warn("non-ascii", owner, line);
  if (line.includes('"')) warn("double quote", owner, line);
  const key = String(line).toLowerCase().replace(/[^a-z0-9]/g, "");
  if (seenLines.has(key)) warn("duplicate line", owner, "and", seenLines.get(key), "|", line);
  seenLines.set(key, owner);
}

for (const e of names) {
  if (!/^[A-Z][a-z]+$/.test(e.name)) warn("name format", e.name);
  if (seenNames.has(e.name.toLowerCase())) warn("duplicate name", e.name);
  seenNames.add(e.name.toLowerCase());
  if (!["m", "f", "n"].includes(e.p)) warn("pronoun field", e.name);
  if (!Array.isArray(e.r) || e.r.length < 3 || e.r.length > 5) warn("red line count", e.name);
  if (!Array.isArray(e.g) || e.g.length < 3 || e.g.length > 5) warn("green line count", e.name);
  for (const t of [e.rt, e.gt]) {
    if (typeof t !== "string" || t.length < 4 || t.length > 30) warn("title length", e.name, t);
    const k = String(t).toLowerCase();
    if (seenTitles.has(k)) warn("duplicate title", e.name, "and", seenTitles.get(k), "|", t);
    seenTitles.set(k, e.name);
    checkBanned(e.name, t);
  }
  for (const l of [...(e.r ?? []), ...(e.g ?? [])]) checkLine(e.name, l);
}

const shows = pools.shows;
for (const l of [...pools.redLines, ...pools.greenLines]) checkLine("pool", l);
for (const l of [...shows.redLines, ...shows.greenLines]) checkLine("shows", l);
for (const l of [...pools.jodi.chaos, ...pools.jodi.cute, ...shows.jodi.chaos, ...shows.jodi.cute]) {
  checkLine("jodi", l.replaceAll("{A}", "Aa").replaceAll("{B}", "Bb"), 80);
}
// Show jokes are about the formats. A contestant's or host's name in one is a mistake.
const SHOW_PEOPLE = /\b(scout|kaa?shvi|love gill|lovepreet|gullu|salman|akanksha|ruru|yogesh|sorab)\b/i;
const showText = [
  ...shows.redLines, ...shows.greenLines, ...shows.redTitles, ...shows.greenTitles, ...shows.redClosers,
  ...shows.greenClosers, ...shows.jodi.t5, ...shows.jodi.t1, ...shows.jodi.chaos, ...shows.jodi.cute, ...shows.jodi.high,
];
for (const l of showText) {
  if (SHOW_PEOPLE.test(l)) warn("names a real person", "shows", l);
  checkBanned("shows", l);
}

// Suzanne's remarks. They sit in a speech bubble and in handwriting on the
// certificate, so they are held to a shorter length than the roast lines.
const remarks = [
  ...pools.redClosers, ...pools.greenClosers, ...shows.redClosers, ...shows.greenClosers,
  ...pools.jodi.closers.high, ...pools.jodi.closers.mid, ...pools.jodi.closers.low, ...shows.jodi.high,
];
for (const l of remarks) checkLine("remark", l, 62);

console.log(`${names.length} names, ${seenLines.size} lines checked, ${problems} problem(s).`);
process.exit(problems ? 1 : 0);
