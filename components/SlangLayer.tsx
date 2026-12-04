"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { SLANG_EVENT, type SlangShout } from "@/lib/slang";

const LIFE_MS = 1900;

/** Draws the words that slang() asks for. Decoration only, so it is hidden from screen readers. */
export function SlangLayer() {
  const [shouts, setShouts] = useState<(SlangShout & { key: number })[]>([]);
  const next = useRef(0);

  useEffect(() => {
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const onShout = (event: Event) => {
      const detail = (event as CustomEvent<SlangShout>).detail;
      if (!detail?.text) return;
      const key = ++next.current;
      // At most three at once; an older one gives way.
      setShouts((list) => [...list.slice(-2), { ...detail, key }]);
      const timer = setTimeout(() => {
        timers.delete(timer);
        setShouts((list) => list.filter((s) => s.key !== key));
      }, LIFE_MS);
      timers.add(timer);
    };
    window.addEventListener(SLANG_EVENT, onShout);
    return () => {
      window.removeEventListener(SLANG_EVENT, onShout);
      timers.forEach(clearTimeout);
    };
  }, []);

  return (
    <div className="slang-layer" aria-hidden="true">
      {shouts.map((s) => {
        // Long phrases get smaller letters so they always fit the screen.
        const longest = Math.max(...s.text.split(" ").map((word) => [...word].length), 3);
        const size = Math.min(24, 118 / longest, 260 / [...s.text].length + 8);
        const style = { top: `${s.top}%`, "--tilt": `${s.tilt}deg`, "--size": `${size}vw` } as CSSProperties;
        return (
          <div key={s.key} className="slang-slot" style={style}>
            <span className={`slang slang-${s.tone} slang-${s.move}`}>{s.text}</span>
          </div>
        );
      })}
    </div>
  );
}
