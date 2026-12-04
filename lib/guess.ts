/**
 * The guess someone makes while the file is being pulled ("red flag or green
 * flag?"), carried from the loading screen to the result. It lives in
 * sessionStorage for a minute, so it only ever applies to the certificate that
 * was just asked for, never to one opened from a shared link.
 */
export type Guess = { key: string; choice: string | null; at: number };

const STORAGE_KEY = "rfb:guess";
const FRESH_MS = 60_000;

/** Record that `key` was just asked for, and what the person guessed, if anything. */
export function saveGuess(key: string, choice: string | null): void {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ key, choice, at: Date.now() }));
  } catch {
    // No storage: the reveal simply plays without the guess.
  }
}

/** The pending guess for `key`, if there is a fresh one. */
export function peekGuess(key: string): Guess | null {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const guess = JSON.parse(raw) as Guess;
    return guess.key === key && Date.now() - guess.at < FRESH_MS ? guess : null;
  } catch {
    return null;
  }
}

/** Forget the guess once it has been answered, so a reload does not replay it. */
export function clearGuess(): void {
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to clear.
  }
}
