import { containsAbuse, validateName } from "./validate";
import { specialKey } from "./specials";

/**
 * The Court of the Group Chat: statements the public files for or against a
 * name. This file holds the rules for what a statement may say. Storage is in
 * lib/courtStore.ts.
 *
 * Statements are the only words on the site that the bureau did not write, so
 * the checks here are strict on purpose. They aim at two things: keeping the
 * site's content rules (dating and texting behaviour only), and making it hard
 * to point a statement at one real person (no numbers, handles, links or
 * places).
 */

export type CourtSide = "red" | "green";

export type Statement = {
  id: string;
  side: CourtSide;
  text: string;
  /** First name the witness typed, or "" for anonymous. Never verified. */
  by: string;
  /** Seconds since 1970. */
  at: number;
  /** How many people pressed "Sustained". */
  ups: number;
};

export type CourtResponse = {
  /** False when the owner has closed the court. Nothing is shown or accepted. */
  open: boolean;
  red: Statement[];
  green: Statement[];
  /** All visible statements, including those beyond the ones returned. */
  counts: { red: number; green: number };
};

export const MIN_STATEMENT = 8;
export const MAX_STATEMENT = 140;

type Check<T> = ({ ok: true } & T) | { ok: false; error: string };

/**
 * Whole words that take a statement off dating behaviour and into identity,
 * looks, money or harm, plus places, which are the easiest way to single out
 * one person ("the one from ..."). Matched on lowercase whole words.
 */
const OFF_LIMITS = [
  // religion and community
  "hindu", "muslim", "sikh", "christian", "jain", "buddhist", "parsi", "brahmin", "dalit", "caste", "jaat", "jat",
  "rajput", "baniya", "bania", "pandit", "mulla", "katua", "bhangi", "chamar", "kafir", "jihad", "jihadi", "sanghi",
  "mandir", "masjid", "mosque", "temple", "church", "gurdwara", "namaz", "allah", "bhagwan", "religion", "dharam",
  // region and language
  "punjabi", "gujarati", "gujju", "bengali", "bong", "tamil", "tamilian", "telugu", "marathi", "bihari", "malayali",
  "mallu", "kannada", "kannadiga", "madrasi", "chinki", "northie", "southie", "northeast", "nepali", "kashmiri",
  "haryanvi", "marwari", "sindhi", "odia", "assamese", "pahadi", "accent",
  // places
  "delhi", "mumbai", "bombay", "bangalore", "bengaluru", "kolkata", "chennai", "hyderabad", "pune", "gurgaon",
  "gurugram", "noida", "ahmedabad", "jaipur", "lucknow", "chandigarh", "indore", "bhopal", "kochi", "patna", "surat",
  "nagpur", "kanpur", "dehradun", "ludhiana", "amritsar", "thane", "ghaziabad", "faridabad",
  // looks and body
  "fat", "fatty", "moti", "mota", "motu", "skinny", "patla", "patli", "ugly", "kala", "kali", "kaali", "kaala",
  "kalu", "gora", "gori", "dusky", "skin", "bald", "ganja", "takla", "tingu", "tall", "lamba", "height", "weight",
  "pimple", "acne",
  // money
  "rich", "poor", "gareeb", "garib", "ameer", "salary", "package", "lpa", "ctc", "broke", "kangaal",
  "kangal", "bhikhari", "bhikari",
  // sexual, violent or dangerous
  "sex", "sexy", "nude", "nudes", "virgin", "pregnant", "rape", "rapist", "molest", "kill", "murder", "suicide",
  "acid", "address",
];
const OFF_LIMITS_RE = new RegExp(`\\b(${OFF_LIMITS.join("|")})\\b`, "i");

/** Anything that works as contact details or a pointer to an account. */
const CONTACT_RE = /@|https?:|www\.|\.(com|in|me|co|net|org|io|app|ly|gg)\b|\b(insta|ig|snap|sc|telegram|tg)\s*(id|handle|:|-)|\b(id|handle|username|number|no)\s*[:=]/i;

/** Roman letters, everyday punctuation and emoji. Nothing the filters cannot read. */
const ALLOWED_RE = /^[\x20-\x7e\p{Extended_Pictographic}‍️]+$/u;

export function validateStatement(raw: string): Check<{ text: string }> {
  const text = raw.replace(/\s+/g, " ").trim();
  if (text.length < MIN_STATEMENT) {
    return { ok: false, error: "Too short. The court needs a full sentence, bestie." };
  }
  if (text.length > MAX_STATEMENT) {
    return { ok: false, error: `Too long. Keep it under ${MAX_STATEMENT} characters.` };
  }
  if (!ALLOWED_RE.test(text)) {
    return { ok: false, error: "English letters and emoji only, so the court can read it." };
  }
  const digits = text.replace(/\D/g, "").length;
  if (/\d{4,}/.test(text) || digits > 6) {
    return { ok: false, error: "No phone numbers, years or roll numbers. '2am' is fine." };
  }
  if (CONTACT_RE.test(text)) {
    return { ok: false, error: "No handles, links or IDs. This is about a name, not a person." };
  }
  if (containsAbuse(text)) {
    return { ok: false, error: "Language. This is a court, not the comment section." };
  }
  if (OFF_LIMITS_RE.test(text)) {
    return {
      ok: false,
      error: "Keep it to dating and texting behaviour. Nothing about community, place, looks or money.",
    };
  }
  if (!/[a-z]{2,}/i.test(text) || /(.)\1{5,}/.test(text)) {
    return { ok: false, error: "That is not a statement. Try words." };
  }
  return { ok: true, text };
}

/** The optional name a witness signs with. Blank means anonymous. */
export function validateWitness(raw: string): Check<{ by: string }> {
  const input = raw.trim();
  if (!input) return { ok: true, by: "" };
  if (specialKey(input)) {
    return { ok: false, error: "Nice try. Sign with your own first name, or stay anonymous." };
  }
  const result = validateName(input);
  if (!result.ok) {
    return { ok: false, error: "Sign with a first name only, or leave it blank to stay anonymous." };
  }
  return { ok: true, by: result.slug.charAt(0).toUpperCase() + result.slug.slice(1) };
}

export function witnessLabel(by: string): string {
  return by || "Anonymous";
}
