import { specialKey } from "./specials";

export type Validation = { ok: true; slug: string } | { ok: false; error: string };

export const MIN_LEN = 2;
export const MAX_LEN = 14;

/**
 * Words that are never accepted as a name. Matching is done on the lowercased
 * input with repeated letters collapsed ("fuuuck" -> "fuck").
 *
 * EXACT entries must equal the whole input, because several are substrings of
 * real names (Harshit, Lakshit, Sheetal). CONTAINS entries are distinctive
 * enough to block anywhere in the input.
 */
const EXACT = new Set([
  "fuck", "fucker", "fuk", "shit", "bitch", "slut", "whore", "hoe", "cunt", "dick", "cock",
  "pusy", "asshole", "ashole", "bastard", "sex", "sexy", "porn", "nude", "nudes", "rape",
  "rapist", "nazi", "hitler", "boobs", "penis", "vagina", "anal", "cum", "horny", "milf",
  "lund", "lauda", "lavda", "loda", "lode", "gand", "gandu", "chut", "randi", "rand",
  "kuta", "kutiya", "kamina", "kamine", "harami", "saala", "sala", "tati", "hijra", "chaka",
  "bc", "mc", "bkl", "bsdk", "mkc", "tmkc", "lodu", "jhant", "jhatu", "chod", "chodu",
  "retard", "fag", "fagot", "nigga", "niga", "niger", "terorist", "pedo", "kill", "die",
]);

const CONTAINS = [
  "fuck", "bhenchod", "behenchod", "bhencho", "benchod", "madarchod", "maderchod", "motherfuck",
  "chutiya", "chutiye", "chutia", "bhosd", "bhosad", "gaand", "bhadwa", "bhadve", "bhadwe",
  "randwa", "lawde", "laude", "lavde", "chodna", "bitch", "asshole", "nigger", "faggot",
  "terrorist", "pedophile", "raand",
];

/** Titles people type instead of a name. Not abusive, just not a first name. */
const NOT_NAMES = new Set(["aunty", "aunti", "auntie", "auntyji", "uncle", "uncleji"]);

function collapse(s: string): string {
  return s.replace(/(.)\1+/g, "$1");
}

export function isAbusive(lower: string): boolean {
  const flat = collapse(lower);
  if (EXACT.has(lower) || EXACT.has(flat)) return true;
  return CONTAINS.some((w) => lower.includes(w) || flat.includes(collapse(w)));
}

/** Words that are fine inside a sentence even though they are refused as a name. */
const FINE_IN_A_SENTENCE = new Set(["die"]);

/** True if any word of a free-text sentence is abusive. Used for court statements. */
export function containsAbuse(text: string): boolean {
  const words = text.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  return words.some((word) => {
    if (FINE_IN_A_SENTENCE.has(word)) return false;
    const flat = collapse(word);
    if (EXACT.has(word) || EXACT.has(flat)) return true;
    return CONTAINS.some((w) => word.includes(w) || flat.includes(collapse(w)));
  });
}

function looksLikeKeyboardMash(lower: string): boolean {
  if (!/[aeiouy]/.test(lower)) return true;
  if (/(.)\1\1\1/.test(lower)) return true;
  if (/[^aeiouy]{6,}/.test(lower)) return true;
  return /^(asdf|qwer|zxcv|hjkl|abcd|test)/.test(lower);
}

/**
 * Check a raw input and turn it into the slug used in URLs and vote keys.
 * Error messages are in Suzanne's voice; she is the one rejecting the form.
 */
export function validateName(raw: string): Validation {
  const input = raw.trim();
  if (!input) {
    return { ok: false, error: "Naam toh likh, bestie. Blank form reject hota hai." };
  }

  const special = specialKey(input);
  if (special) return { ok: true, slug: special };

  if (/\s/.test(input)) {
    return { ok: false, error: "First name only. Surname ka kya karna hai, bestie?" };
  }
  if (/\d/.test(input)) {
    return { ok: false, error: "Numbers nahi chalenge. Yeh naam hai ya OTP?" };
  }
  if (!/^[a-zA-Z]+$/.test(input)) {
    return { ok: false, error: "Sirf A to Z letters. Emoji ka certificate nahi banta." };
  }
  if (input.length < MIN_LEN) {
    return { ok: false, error: "Ek letter? Poora naam likh, initials nahi." };
  }
  if (input.length > MAX_LEN) {
    return { ok: false, error: `Itna lamba naam? ${MAX_LEN} letters tak hi form mein aata hai.` };
  }

  const lower = input.toLowerCase();
  if (isAbusive(lower)) {
    return { ok: false, error: "Yeh naam nahi hai. Yeh waali file main nahi kholti." };
  }
  if (NOT_NAMES.has(lower)) {
    return { ok: false, error: "Yeh naam nahi, designation hai. Asli first name daal." };
  }
  if (looksLikeKeyboardMash(lower)) {
    return { ok: false, error: "Keyboard pe so gayi kya? Asli naam daal." };
  }

  return { ok: true, slug: lower };
}

/** Parse a slug that arrived in a URL. Returns null if it should not exist. */
export function parseSlug(param: string): string | null {
  let decoded = param;
  try {
    decoded = decodeURIComponent(param);
  } catch {
    return null;
  }
  const result = validateName(decoded);
  return result.ok ? result.slug : null;
}
