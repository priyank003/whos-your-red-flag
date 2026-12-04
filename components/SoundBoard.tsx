"use client";

import { useEffect, useSyncExternalStore } from "react";
import { isSfxName, setSfxEnabled, sfx, sfxAny, sfxEnabled, subscribeSfx, unlockSfx } from "@/lib/sfx";

/**
 * Gives every button a sound without each one having to ask for it.
 *
 * Any button-like element makes the ordinary "tap" sound. An element can pick
 * a different one with `data-sfx="pop"`, list several to get a different one
 * each time (`data-sfx="chirp boing"`), or stay silent with `data-sfx="none"`
 * when its own code plays a sound that depends on what happened (a vote
 * landing, a form being rejected).
 */
const TAPPABLE = "[data-sfx], .btn, .share-chip, .court-tab, .hearing-react, .hearing-role";

export function SoundBoard() {
  useEffect(() => {
    const onPress = (event: Event) => {
      unlockSfx();
      const target = event.target instanceof Element ? event.target.closest(TAPPABLE) : null;
      if (!target || (target as HTMLButtonElement).disabled) return;
      const choice = target.getAttribute("data-sfx");
      if (choice === "none") return;
      const names = (choice ?? "tap").split(/\s+/).filter(isSfxName);
      if (names.length) sfxAny(names);
    };
    document.addEventListener("pointerdown", onPress, { capture: true, passive: true });
    document.addEventListener("keydown", unlockSfx, { capture: true, passive: true });
    return () => {
      document.removeEventListener("pointerdown", onPress, { capture: true });
      document.removeEventListener("keydown", unlockSfx, { capture: true });
    };
  }, []);
  return null;
}

/** The one switch that turns every sound on or off. */
export function SoundToggle() {
  const on = useSyncExternalStore(subscribeSfx, sfxEnabled, () => true);
  return (
    <button
      type="button"
      className="sound-toggle"
      data-sfx="none"
      aria-pressed={on}
      aria-label={on ? "Sound is on. Turn sound off." : "Sound is off. Turn sound on."}
      title={on ? "Sound on" : "Sound off"}
      onClick={() => {
        setSfxEnabled(!on);
        if (!on) sfx("squeak");
      }}
    >
      <span aria-hidden="true">{on ? "🔊" : "🔇"}</span>
    </button>
  );
}
