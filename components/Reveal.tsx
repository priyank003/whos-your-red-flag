"use client";

import { useEffect, useRef, useState } from "react";
import { CLOCKED_LINES, MISSED_LINES } from "@/lib/copy";
import { clearGuess, peekGuess } from "@/lib/guess";
import { isSfxName, sfx, sfxAny } from "@/lib/sfx";
import { SLANG, slang, slangAny, type SlangTone } from "@/lib/slang";
import { track } from "@/lib/track";
import { Confetti } from "./Share";

export type Outcome = { ok: boolean; line: string };

/** When the stamps land, matching the stamp animation on the certificate. */
const STAMP_TIMES = [0.55, 0.95, 1.35];
const STING_AT = 1.65;
/** Late enough that the verdict's own sound has had its moment. */
const VERDICT_MS = 3300;
const TOAST_MS = 4600;

/** Reveals whose sounds are already scheduled. React runs effects twice in development. */
const scheduled = new Set<string>();

/** Picks the same item for the same key every time, so a name always gets the same sting. */
export function pickFor<T>(key: string, items: T[]): T {
  let hash = 0;
  for (const ch of key) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return items[hash % items.length];
}

/**
 * The reveal of a result that was just asked for: three stamp thuds, a sting
 * for the verdict, and, if the person guessed on the loading screen, whether
 * they clocked it. `sting` is one or more sound names separated by spaces,
 * played one after another.
 *
 * A result opened from a shared link has no pending guess, so none of this
 * runs: a page that makes noise before anyone has touched it would be rude,
 * and browsers would block it anyway.
 */
export function useReveal(
  key: string,
  sting: string,
  correct: (choice: string) => boolean,
  shout?: { words: readonly string[]; tone: SlangTone },
): Outcome | null {
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const judge = useRef(correct);
  const words = useRef(shout);
  useEffect(() => {
    judge.current = correct;
    words.current = shout;
  });

  useEffect(() => {
    const guess = peekGuess(key);
    if (!guess) return;
    const id = `${key}:${guess.at}`;
    if (!scheduled.has(id)) {
      scheduled.add(id);
      track(key.startsWith("jodi:") ? "jodi" : "check");
      for (const at of STAMP_TIMES) sfx("thud", at);
      sting
        .split(" ")
        .filter(isSfxName)
        .forEach((name, i) => sfx(name, STING_AT + i * 0.22));
      // The word lands with the sting.
      if (words.current) slangAny(words.current.words, { tone: words.current.tone, delay: STING_AT });
    }
    const choice = guess.choice;
    if (!choice) {
      clearGuess();
      return;
    }
    const show = setTimeout(() => {
      clearGuess();
      const ok = judge.current(choice);
      const lines = ok ? CLOCKED_LINES : MISSED_LINES;
      setOutcome({ ok, line: lines[Math.floor(Math.random() * lines.length)] });
      track(ok ? "guess_right" : "guess_wrong");
      if (ok) {
        sfx("kaching");
        sfx("yay", 0.3);
        slangAny(SLANG.right, { tone: "gold", top: 58 });
      } else {
        // You played yourself. A different humiliation each time.
        sfxAny(["honk", "toot", "goat", "slideDown", "quack"]);
        const word = SLANG.wrong[Math.floor(Math.random() * SLANG.wrong.length)];
        slang(word, { tone: "red", move: word.startsWith("FAA") || word.startsWith("NAHI") ? "stretch" : undefined, top: 58 });
      }
    }, VERDICT_MS);
    const hide = setTimeout(() => setOutcome(null), VERDICT_MS + TOAST_MS);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, [key, sting]);

  return outcome;
}

const CLOCKED_PIECES = ["🎯", "✨", "💅", "🫵"];

/** The sticker that slaps onto the screen to say whether the guess was right. */
export function ClockedToast({ outcome }: { outcome: Outcome | null }) {
  if (!outcome) return null;
  return (
    <>
      {outcome.ok && <Confetti burst={1} pieces={CLOCKED_PIECES} />}
      <div className={`clocked-toast ${outcome.ok ? "clocked-yes" : "clocked-no"}`} role="status">
        <p className="clocked-stamp">{outcome.ok ? "Clocked it" : "Not clocked"}</p>
        <p className="clocked-line">{outcome.line}</p>
      </div>
    </>
  );
}
