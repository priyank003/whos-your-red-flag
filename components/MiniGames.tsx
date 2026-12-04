"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  BLUSH_LINES,
  blushLevel,
  BOX_SECONDS,
  boxTitle,
  CHANGED_SIGNS,
  CITATIONS,
  EX_TEXTS,
  EXCUSES,
  FELL_LINES,
  GIFTS,
  GRIEVANCES,
  HIT_WORDS,
  LOVE_SECONDS,
  loveTitle,
  type BoxStats,
  type Gift,
  type LoveStats,
} from "@/lib/games";
import { sfx, sfxAny } from "@/lib/sfx";
import { whatsappLink } from "@/lib/share";
import { slang, slangAny } from "@/lib/slang";
import { track } from "@/lib/track";
import { GameBuddy, type BuddyMood } from "./GameBuddy";

export type GameKind = "box" | "love";

const pick = <T,>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)];
/** A random amount up to `max`. Only ever called from taps and timers. */
const upTo = (max: number): number => Math.random() * max;
const buzz = (ms: number) => {
  try {
    navigator.vibrate?.(ms);
  } catch {
    // Not every phone allows it.
  }
};

/** Words and stickers that pop up where something happened and float away. */
type Pop = { key: number; x: number; y: number; text: string; kind: "hit" | "why" | "bad" | "good" | "gift" };

function usePops() {
  const [pops, setPops] = useState<Pop[]>([]);
  const next = useRef(0);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const all = timers.current;
    return () => all.forEach(clearTimeout);
  }, []);
  const pop = useCallback((x: number, y: number, text: string, kind: Pop["kind"], life = 900) => {
    const key = ++next.current;
    setPops((list) => [...list.slice(-9), { key, x, y, text, kind }]);
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      setPops((list) => list.filter((p) => p.key !== key));
    }, life);
    timers.current.add(timer);
  }, []);
  return { pops, pop };
}

function Pops({ pops }: { pops: Pop[] }) {
  return (
    <>
      {pops.map((p) => (
        <span key={p.key} className={`game-pop game-pop-${p.kind}`} style={{ left: `${p.x}%`, top: `${p.y}%` }} aria-hidden="true">
          {p.text}
        </span>
      ))}
    </>
  );
}

/** Seconds left, counting down only while `running`. */
function useCountdown(seconds: number, running: boolean, onEnd: () => void): number {
  const [left, setLeft] = useState(seconds);
  const end = useRef(onEnd);
  useEffect(() => {
    end.current = onEnd;
  });
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, [running]);
  useEffect(() => {
    if (running && left === 0) end.current();
  }, [left, running]);
  return left;
}

function Shell({
  tone,
  title,
  kicker,
  onClose,
  children,
}: {
  tone: "red" | "green";
  title: string;
  kicker: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  // The page behind must not scroll while a game is on.
  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
    };
  }, []);
  return (
    <div className={`game-shell game-shell-${tone}`} role="dialog" aria-modal="true" aria-label={title}>
      <header className="game-head">
        <div className="min-w-0">
          <p className="font-type text-[0.65rem] uppercase tracking-[0.18em] opacity-80">{kicker}</p>
          <h2 className="truncate text-2xl font-extrabold leading-none">{title}</h2>
        </div>
        <button type="button" className="game-close" onClick={onClose} aria-label="Close the game">
          ✕
        </button>
      </header>
      {children}
    </div>
  );
}

function Meter({ label, value, tone }: { label: string; value: number; tone: "red" | "green" }) {
  return (
    <div className="min-w-0 flex-1">
      <p className="flex justify-between text-xs font-extrabold uppercase tracking-wider">
        <span>{label}</span>
        <span className="tabular-nums">{Math.round(value)}%</span>
      </p>
      <div className="game-meter" role="img" aria-label={`${label}: ${Math.round(value)} percent`}>
        <div className={`game-meter-fill game-meter-${tone}`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
      </div>
    </div>
  );
}

function Receipt({
  heading,
  title,
  rows,
  note,
  shareText,
  onAgain,
  onClose,
  againLabel,
}: {
  heading: string;
  title: string;
  rows: [string, string][];
  note: string;
  shareText: string;
  onAgain: () => void;
  onClose: () => void;
  againLabel: string;
}) {
  return (
    <div className="game-receipt pop-in" role="status">
      <p className="font-type text-xs uppercase tracking-[0.2em]">{heading}</p>
      <p className="mt-1 text-2xl font-extrabold leading-tight">{title}</p>
      <dl className="game-receipt-rows">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <p className="text-sm leading-snug">{note}</p>
      <div className="mt-3 flex flex-col gap-2">
        <a
          className="btn btn-whatsapp w-full text-lg"
          data-sfx="swoosh"
          href={whatsappLink(shareText)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => track("share")}
        >
          Send this receipt
        </a>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn btn-pink text-base" onClick={onAgain}>
            {againLabel}
          </button>
          <button type="button" className="btn text-base" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The Ring of Closure
// ---------------------------------------------------------------------------

type BoxPhase = "intro" | "play" | "finish" | "ko" | "result";

function boxMood(ego: number): Exclude<BuddyMood, "ko" | "shy" | "blush" | "hearts" | "melt"> {
  return ego > 80 ? "smug" : ego > 55 ? "gaslight" : ego > 30 ? "bargain" : ego > 10 ? "cry" : "broken";
}

function BoxingGame({ display, url, onClose }: { display: string; url: string; onClose: () => void }) {
  const [phase, setPhase] = useState<BoxPhase>("intro");
  const [ego, setEgo] = useState(100);
  const [combo, setCombo] = useState(0);
  const [line, setLine] = useState(EXCUSES.smug[0]);
  const [sign, setSign] = useState<string | null>(null);
  const [swing, setSwing] = useState(0);
  const [chappal, setChappal] = useState(0);
  const [stats, setStats] = useState<BoxStats>({ punches: 0, best: 0, fell: 0, chappals: 0, excuses: 0, ko: false, ego: 100 });
  const { pops, pop } = usePops();

  // The live numbers, for the tap handler, which must not wait for a re-render.
  const live = useRef({ ego: 100, combo: 0, last: 0, punches: 0, best: 0, fell: 0, chappals: 0, excuses: 0, sign: false, why: 0 });

  // The BLOCK button ignores taps for a moment after it appears, so a flurry
  // of punches does not press it by accident.
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (phase !== "finish") return;
    const timer = setTimeout(() => setArmed(true), 650);
    return () => {
      clearTimeout(timer);
      setArmed(false);
    };
  }, [phase]);
  const cool = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (cool.current && clearTimeout(cool.current)), []);

  const finish = useCallback((ko: boolean) => {
    const l = live.current;
    setStats({ punches: l.punches, best: l.best, fell: l.fell, chappals: l.chappals, excuses: l.excuses, ko, ego: Math.max(0, Math.round(l.ego)) });
    setSign(null);
    l.sign = false;
    if (ko) {
      setPhase("ko");
      sfx("bell");
      sfx("doom", 0.15);
      sfx("cheer", 0.7);
      slang("BLOCKED 🚫", { tone: "red", move: "slam" });
      buzz(200);
    } else {
      setPhase("result");
      sfx("bell");
      sfx("crickets", 0.4);
    }
  }, []);

  const left = useCountdown(BOX_SECONDS, phase === "play", () => finish(false));

  useEffect(() => {
    if (phase !== "ko") return;
    const timer = setTimeout(() => setPhase("result"), 1900);
    return () => clearTimeout(timer);
  }, [phase]);

  // The dummy keeps talking. What it says depends on how much ego is left.
  const mood = phase === "ko" || (phase === "result" && stats.ko) ? "ko" : boxMood(ego);
  useEffect(() => {
    if (phase !== "play" || mood === "ko") return;
    const say = () => {
      live.current.excuses += 1;
      setLine((current) => pick(EXCUSES[mood].filter((l) => l !== current)));
    };
    const first = setTimeout(say, 0);
    const timer = setInterval(say, 2300);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [phase, mood]);

  // Every few seconds it tries "I've changed". Hitting it then means you fell for it.
  useEffect(() => {
    if (phase !== "play") return;
    let up: ReturnType<typeof setTimeout>;
    let down: ReturnType<typeof setTimeout>;
    const schedule = () => {
      up = setTimeout(
        () => {
          live.current.sign = true;
          setSign(pick(CHANGED_SIGNS));
          sfx("squeak");
          down = setTimeout(() => {
            live.current.sign = false;
            setSign(null);
            schedule();
          }, 1400);
        },
        3200 + upTo(3200),
      );
    };
    schedule();
    return () => {
      clearTimeout(up);
      clearTimeout(down);
    };
  }, [phase]);

  const start = () => {
    live.current = { ego: 100, combo: 0, last: 0, punches: 0, best: 0, fell: 0, chappals: 0, excuses: 0, sign: false, why: 0 };
    setEgo(100);
    setCombo(0);
    setSign(null);
    setLine(EXCUSES.smug[0]);
    setPhase("play");
    sfx("bell");
    track("game_box");
  };

  const land = (damage: number, x: number, y: number) => {
    const l = live.current;
    const now = performance.now();
    l.combo = now - l.last < 950 ? l.combo + 1 : 1;
    l.last = now;
    // Stop punching and the combo cools off. There is a moment's grace to reach for the chappal.
    if (cool.current) clearTimeout(cool.current);
    cool.current = setTimeout(() => {
      live.current.combo = 0;
      setCombo(0);
    }, 1700);
    l.best = Math.max(l.best, l.combo);
    l.punches += 1;
    l.ego = Math.max(0, l.ego - damage);
    setEgo(l.ego);
    setCombo(l.combo);
    setSwing((n) => n + 1);
    // Every fifth punch says what it is for.
    if (l.punches % 5 === 0) {
      pop(50, 21, GRIEVANCES[l.why++ % GRIEVANCES.length], "why", 1300);
    } else {
      pop(x, y, pick(HIT_WORDS), "hit");
    }
    if (l.combo > 0 && l.combo % 10 === 0) slangAny([`${l.combo} COMBO`, "EMOTIONAL DAMAGE", "NO MERCY"], { tone: "gold", top: 24 });
    if (l.ego <= 0) {
      setPhase("finish");
      setSign(null);
      l.sign = false;
      sfx("gasp");
    }
  };

  const hit = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (phase !== "play") return;
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * 100;
    const y = ((event.clientY - box.top) / box.height) * 100;
    const l = live.current;
    if (l.sign) {
      // You believed it. The ego recovers and the combo is gone.
      l.fell += 1;
      l.combo = 0;
      l.ego = Math.min(100, l.ego + 12);
      l.sign = false;
      setSign(null);
      setEgo(l.ego);
      setCombo(0);
      pop(50, 30, pick(FELL_LINES), "bad", 1300);
      sfx("slideDown");
      buzz(120);
      return;
    }
    sfxAny(["punch", "thwack", "slap", "bonk"]);
    buzz(18);
    land(0.95 + Math.min(l.combo, 12) * 0.07, x, y);
  };

  const throwChappal = () => {
    if (phase !== "play" || live.current.combo < 8) return;
    live.current.chappals += 1;
    setChappal((n) => n + 1);
    sfx("slap");
    sfx("boing", 0.12);
    buzz(60);
    slang("CHAPPAL 🩴", { tone: "gold", move: "zoom", top: 34 });
    land(7, 50, 40);
    // A chappal costs the combo. Mummy's rules.
    live.current.combo = 0;
    setCombo(0);
  };

  const bumps = ego > 70 ? 0 : ego > 45 ? 1 : ego > 20 ? 2 : 3;
  const title = boxTitle(stats);
  const share = `🥊 I took ${display} to the Ring of Closure.\n${stats.punches} punches, ${stats.excuses} excuses heard, ${stats.fell} "I've changed" believed.\nVerdict: ${title}.\n\nWho needs a word in the ring? 👉 ${url}`;

  return (
    <Shell tone="red" kicker="Bureau-ordered anger management" title="The Ring of Closure" onClose={onClose}>
      <div className="game-hud">
        <Meter label={`${display}'s ego`} value={ego} tone="red" />
        <div className="game-clock" aria-label={`${left} seconds left`}>
          {left}
        </div>
      </div>

      <div className={`game-arena game-ring ${phase === "play" ? "is-live" : ""}`} onPointerDown={hit}>
        <div className="game-ropes" aria-hidden="true" />
        {combo >= 3 && phase === "play" && (
          <p key={combo} className="game-combo" aria-hidden="true">
            {combo}x
          </p>
        )}
        {phase !== "intro" && phase !== "result" && (
          <p key={line} className="game-speech pop-in" aria-live="polite">
            {phase === "finish" ? "Okay. I'm done. Just... block me." : phase === "ko" ? "..." : line}
          </p>
        )}
        <div className={`game-buddy ${phase === "ko" || (phase === "result" && stats.ko) ? "is-ko" : "is-bobbing"}`}>
          <div key={swing} className={swing === 0 ? "" : swing % 2 ? "buddy-hit-a" : "buddy-hit-b"}>
            <GameBuddy name={display} mood={mood} bumps={bumps} tone="red" />
          </div>
          {sign && (
            <p className="game-sign" aria-live="assertive">
              {sign}
            </p>
          )}
        </div>
        {swing > 0 && phase === "play" && (
          <span key={`g${swing}`} className={`game-glove ${swing % 2 ? "game-glove-left" : "game-glove-right"}`} aria-hidden="true">
            🥊
          </span>
        )}
        {chappal > 0 && (
          <span key={`c${chappal}`} className="game-chappal" aria-hidden="true">
            🩴
          </span>
        )}
        <Pops pops={pops} />

        {phase === "intro" && (
          <div className="game-card pop-in">
            <p className="text-3xl font-extrabold leading-none">Round one. 🥊</p>
            <ul className="mt-2 list-disc pl-5 text-left text-base leading-snug">
              <li>Tap the dummy to punch. Fast taps build a combo.</li>
              <li>
                When the sign says <b>&ldquo;I&apos;ve changed&rdquo;</b>, hands off. Hit it and you have fallen for it. Again.
              </li>
              <li>Combo of 8 unlocks the chappal.</li>
              <li>Empty the ego in {BOX_SECONDS} seconds, then block.</li>
            </ul>
            <button type="button" data-sfx="none" className="btn btn-pink mt-3 w-full text-xl" onClick={start}>
              Ring the bell
            </button>
            <p className="mt-2 text-xs opacity-80">No {display}s are harmed. It is a pillow with attitude.</p>
          </div>
        )}

        {phase === "finish" && (
          <button type="button" data-sfx="none" className={`game-finisher ${armed ? "" : "is-arming"}`} onClick={() => finish(true)}>
            🚫 BLOCK
          </button>
        )}

        {phase === "result" && (
          <Receipt
            heading="Closure receipt"
            title={title}
            rows={[
              ["Punches thrown", String(stats.punches)],
              ["Best combo", `${stats.best}x`],
              ["Excuses heard", String(stats.excuses)],
              ["Chappals deployed", String(stats.chappals)],
              ['"I\'ve changed" believed', String(stats.fell)],
              ["Ego remaining", stats.ko ? "0%. Blocked." : `${stats.ego}%. Escaped.`],
            ]}
            note={
              stats.ko
                ? "Closure achieved. The bureau notes you did not need a single 'we should talk'."
                : `Time. ${display} left with some ego intact and will text "hey stranger" in 3 to 5 business months.`
            }
            shareText={share}
            againLabel="Rematch"
            onAgain={start}
            onClose={onClose}
          />
        )}
      </div>

      <div className="game-tray">
        <button
          type="button"
          data-sfx="none"
          className={`game-move ${combo >= 8 && phase === "play" ? "is-ready" : ""}`}
          onClick={throwChappal}
          disabled={phase !== "play" || combo < 8}
        >
          <span aria-hidden="true">🩴</span> {combo >= 8 && phase === "play" ? "Throw the chappal!" : "Chappal: needs 8x combo"}
        </button>
      </div>
    </Shell>
  );
}

// ---------------------------------------------------------------------------
// The Bare Minimum Awards
// ---------------------------------------------------------------------------

type LovePhase = "intro" | "play" | "melt" | "result";

function loveMood(blush: number): Extract<BuddyMood, "shy" | "blush" | "hearts" | "melt"> {
  return blush >= 100 ? "melt" : blush >= 62 ? "hearts" : blush >= 28 ? "blush" : "shy";
}

type ExText = { key: number; text: string; top: number };

function LoveGame({ display, url, onClose }: { display: string; url: string; onClose: () => void }) {
  const [phase, setPhase] = useState<LovePhase>("intro");
  const [blush, setBlush] = useState(0);
  const [wish, setWish] = useState<Gift>("💐");
  const [line, setLine] = useState(BLUSH_LINES.shy[0]);
  const [flying, setFlying] = useState<{ key: number; gift: Gift; from: number }[]>([]);
  const [ex, setEx] = useState<ExText | null>(null);
  const [wiggle, setWiggle] = useState(0);
  const [stats, setStats] = useState<LoveStats>({ gifts: 0, perfect: 0, blocked: 0, missed: 0, melted: false, blush: 0 });
  const { pops, pop } = usePops();
  const live = useRef({ blush: 0, gifts: 0, perfect: 0, blocked: 0, missed: 0, wish: "💐" as Gift, cite: 0, key: 0, ex: 0, exOpen: 0 });

  const finish = useCallback((melted: boolean) => {
    const l = live.current;
    setStats({ gifts: l.gifts, perfect: l.perfect, blocked: l.blocked, missed: l.missed, melted, blush: Math.round(l.blush) });
    setEx(null);
    live.current.exOpen = 0;
    if (melted) {
      setPhase("melt");
      sfx("choir");
      sfx("yay", 0.5);
      slang("MELTED 🫠", { tone: "green", move: "wobble" });
      buzz(160);
    } else {
      setPhase("result");
      sfx("ding");
    }
  }, []);

  const left = useCountdown(LOVE_SECONDS, phase === "play", () => finish(false));

  useEffect(() => {
    if (phase !== "melt") return;
    const timer = setTimeout(() => setPhase("result"), 2100);
    return () => clearTimeout(timer);
  }, [phase]);

  const mood = phase === "melt" || (phase === "result" && stats.melted) ? "melt" : loveMood(blush);

  // What they are secretly hoping for changes every few seconds.
  useEffect(() => {
    if (phase !== "play") return;
    const change = () => {
      const next = pick(GIFTS.filter((g) => g !== live.current.wish));
      live.current.wish = next;
      setWish(next);
    };
    const timer = setInterval(change, 3400);
    return () => clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    if (phase !== "play") return;
    const say = () => setLine((current) => pick(BLUSH_LINES[mood].filter((l) => l !== current)));
    const first = setTimeout(say, 0);
    const timer = setInterval(say, 2600);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [phase, mood]);

  // A text from the past slides in. Block it before it lands.
  useEffect(() => {
    if (phase !== "play") return;
    let arrive: ReturnType<typeof setTimeout>;
    let land: ReturnType<typeof setTimeout>;
    const schedule = () => {
      arrive = setTimeout(
        () => {
          const key = ++live.current.ex;
          live.current.exOpen = key;
          setEx({ key, text: pick(EX_TEXTS), top: 28 + upTo(5) });
          sfx("quack");
          land = setTimeout(() => {
            const l = live.current;
            if (l.exOpen === key) {
              // Nobody blocked it.
              l.exOpen = 0;
              l.missed += 1;
              l.blush = Math.max(0, l.blush - 14);
              setBlush(l.blush);
              setEx(null);
              pop(50, 34, "THEY SAW IT. AWKWARD.", "bad", 1400);
              sfx("crickets");
            }
            schedule();
          }, 2700);
        },
        2400 + upTo(2800),
      );
    };
    schedule();
    return () => {
      clearTimeout(arrive);
      clearTimeout(land);
    };
  }, [phase, pop]);

  const start = () => {
    live.current = { blush: 0, gifts: 0, perfect: 0, blocked: 0, missed: 0, wish: "💐", cite: 0, key: 0, ex: live.current.ex, exOpen: 0 };
    setBlush(0);
    setWish("💐");
    setEx(null);
    setFlying([]);
    setLine(BLUSH_LINES.shy[0]);
    setPhase("play");
    sfx("sparkle");
    track("game_love");
  };

  const give = (gift: Gift, index: number) => {
    if (phase !== "play") return;
    const l = live.current;
    const perfect = gift === l.wish;
    l.gifts += 1;
    if (perfect) l.perfect += 1;
    l.blush = Math.min(100, l.blush + (perfect ? 4.5 : 1.6));
    setBlush(l.blush);
    setWiggle((n) => n + 1);
    const key = ++l.key;
    setFlying((list) => [...list.slice(-7), { key, gift, from: 10 + index * 20 }]);
    setTimeout(() => setFlying((list) => list.filter((f) => f.key !== key)), 650);
    buzz(12);
    if (perfect) {
      sfx("kaching");
      pop(50, 62, "EXACTLY WHAT THEY WANTED", "good", 900);
      // They want something else now.
      const next = pick(GIFTS.filter((g) => g !== gift));
      l.wish = next;
      setWish(next);
    } else {
      sfxAny(["pop", "ding", "sparkle", "chirp"]);
    }
    if (l.gifts % 3 === 0) pop(50, 21, CITATIONS[l.cite++ % CITATIONS.length], "why", 1400);
    if (l.blush >= 100) finish(true);
  };

  const block = () => {
    if (!ex || phase !== "play") return;
    const l = live.current;
    l.exOpen = 0;
    l.blocked += 1;
    l.blush = Math.min(100, l.blush + 5);
    setBlush(l.blush);
    setEx(null);
    pop(50, ex.top + 4, "BLOCKED 🚫", "good", 1000);
    sfx("thwack");
    buzz(40);
    if (l.blush >= 100) finish(true);
  };

  const title = loveTitle(stats);
  const share = `💐 I gave ${display} ${stats.gifts} gifts for doing the bare minimum.\nBlush level: ${blushLevel(stats.blush)}. Exes blocked: ${stats.blocked}.\nVerdict: ${title}.\n\nWho deserves flowers (or the boxing ring)? 👉 ${url}`;

  return (
    <Shell tone="green" kicker="Awards for basic decency" title="The Bare Minimum Awards" onClose={onClose}>
      <div className="game-hud">
        <Meter label="Blush" value={blush} tone="green" />
        <div className="game-clock" aria-label={`${left} seconds left`}>
          {left}
        </div>
      </div>

      <div className="game-arena game-garden">
        <div className="game-hearts" aria-hidden="true" />
        {phase === "play" && (
          <p className="game-wish" aria-live="polite">
            <span className="sr-only">Wishing for </span>
            <span key={wish} className="game-wish-gift pop-in">
              {wish}
            </span>
            <span className="text-[0.62rem] font-extrabold uppercase leading-none tracking-wider">wants</span>
          </p>
        )}
        {(phase === "play" || phase === "melt") && (
          <p key={line} className="game-speech pop-in" aria-live="polite">
            {phase === "melt" ? "..." : line}
          </p>
        )}
        <div className={`game-buddy ${mood === "melt" ? "is-melting" : blush >= 62 ? "is-floating" : "is-bobbing"}`}>
          <div key={wiggle} className={wiggle === 0 ? "" : "buddy-giggle"}>
            <GameBuddy name={display} mood={mood} blush={blush / 100} tone="green" />
          </div>
        </div>
        {flying.map((f) => (
          <span key={f.key} className="game-gift-fly" style={{ left: `${f.from}%` }} aria-hidden="true">
            {f.gift}
          </span>
        ))}
        {ex && phase === "play" && (
          <button key={ex.key} type="button" data-sfx="none" className="game-ex" style={{ top: `${ex.top}%` }} onClick={block}>
            <span aria-hidden="true">📱</span> ex: &ldquo;{ex.text}&rdquo; <b>BLOCK</b>
          </button>
        )}
        <Pops pops={pops} />

        {phase === "intro" && (
          <div className="game-card pop-in">
            <p className="text-3xl font-extrabold leading-none">Spoil them. 💐</p>
            <ul className="mt-2 list-disc pl-5 text-left text-base leading-snug">
              <li>Tap gifts to hand them over. Each one comes with an award for basic decency.</li>
              <li>The bubble shows what they secretly want. Get it right for a bigger blush.</li>
              <li>
                A text from the ex will slide in. <b>Block it</b> before it lands.
              </li>
              <li>Fill the blush meter in {LOVE_SECONDS} seconds.</li>
            </ul>
            <button type="button" data-sfx="none" className="btn btn-green mt-3 w-full text-xl" onClick={start}>
              Start the ceremony
            </button>
            <p className="mt-2 text-xs opacity-80">The bar is on the floor. {display} stepped over it. Applause.</p>
          </div>
        )}

        {phase === "result" && (
          <Receipt
            heading="Certificate of pookie-fication"
            title={title}
            rows={[
              ["Gifts given", String(stats.gifts)],
              ["Exactly what they wanted", String(stats.perfect)],
              ["Exes blocked", String(stats.blocked)],
              ["Ex texts that got through", String(stats.missed)],
              ["Blush level", stats.melted ? "tomato. Melted." : `${blushLevel(stats.blush)} (${stats.blush}%)`],
            ]}
            note={
              stats.melted
                ? `${display} has been loved into a puddle for replying on time. Standards remain on the floor; the floor is very happy.`
                : `Time. ${display} is flattered but not melted. The bureau suggests more chocolate and fewer excuses.`
            }
            shareText={share}
            againLabel="Again"
            onAgain={start}
            onClose={onClose}
          />
        )}
      </div>

      <div className="game-tray game-gifts">
        {GIFTS.map((gift, i) => (
          <button
            key={gift}
            type="button"
            data-sfx="none"
            className={`game-gift ${gift === wish && phase === "play" ? "is-wanted" : ""}`}
            onClick={() => give(gift, i)}
            disabled={phase !== "play"}
            aria-label={`Give ${gift}`}
          >
            {gift}
          </button>
        ))}
      </div>
    </Shell>
  );
}

// ---------------------------------------------------------------------------
// The card on the name's page
// ---------------------------------------------------------------------------

/**
 * Two mini games for after the verdict. `suggested` is the one that fits how
 * the visitor voted (or the certificate, if they have not voted yet); the
 * other is always one tap away, because feelings are complicated.
 */
export function MiniGames({ display, url, suggested }: { display: string; url: string; suggested: GameKind }) {
  const [open, setOpen] = useState<GameKind | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const other: GameKind = suggested === "box" ? "love" : "box";

  return (
    <>
      <section className={`card overflow-hidden ${suggested === "box" ? "game-teaser-red" : "game-teaser-green"}`} aria-labelledby="games-heading">
        <div className="p-4">
          <p className="ribbon text-xs">After-hours at the bureau</p>
          <h2 id="games-heading" className="mt-2 text-2xl font-extrabold leading-tight">
            {suggested === "box" ? `Got something to say to ${display}?` : `${display} deserves a little something`}
          </h2>
          <p className="mt-1 text-base leading-snug">
            {suggested === "box"
              ? "Say it with your fists. 30 seconds in the ring with a pillow that has their name and all of their excuses."
              : "Shower them with gifts for doing the bare minimum. Watch out for texts from the ex."}
          </p>
          <button type="button" data-sfx="pop" className="btn btn-ink mt-3 w-full text-xl" onClick={() => setOpen(suggested)}>
            {suggested === "box" ? "🥊 Enter the Ring of Closure" : "💐 Open the Bare Minimum Awards"}
          </button>
          <button type="button" data-sfx="tap" className="game-switch" onClick={() => setOpen(other)}>
            {other === "love" ? `Actually, ${display} is a sweetheart. Bring flowers 💐` : `Actually, I have beef with ${display} 🥊`}
          </button>
        </div>
      </section>
      {open === "box" && <BoxingGame display={display} url={url} onClose={close} />}
      {open === "love" && <LoveGame display={display} url={url} onClose={close} />}
    </>
  );
}
