"use client";

import { useState } from "react";
import { CATCHPHRASES } from "@/lib/copy";
import { Suzanne, type Mood } from "./Suzanne";

const MOODS: Mood[] = ["judging", "happy", "shook"];

/** Suzanne with a speech bubble. Tap her and she says something else. */
export function SuzanneTalks({ line, size = 84 }: { line: string; size?: number }) {
  const [taps, setTaps] = useState(0);
  const text = taps === 0 ? line : CATCHPHRASES[(taps - 1) % CATCHPHRASES.length];
  return (
    <div className="flex items-center gap-4 text-left">
      <button
        type="button"
        data-sfx="rimshot crickets squeak boing laugh"
        className="shrink-0 rounded-full transition-transform active:scale-90"
        onClick={() => setTaps((t) => t + 1)}
        aria-label="Suzanne. Tap for her opinion."
      >
        <Suzanne size={size} mood={MOODS[taps % MOODS.length]} />
      </button>
      <p key={taps} className="bubble pop-in text-lg" aria-live="polite">
        {text}
        <span className="block font-type text-[0.68rem] font-normal uppercase tracking-wider opacity-70">
          Suzanne, Chief Bestie Officer
        </span>
      </p>
    </div>
  );
}
