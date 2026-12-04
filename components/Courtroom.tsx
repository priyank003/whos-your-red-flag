"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { MAX_STATEMENT, witnessLabel, type CourtResponse, type CourtSide, type Statement } from "@/lib/court";
import type { NameResult } from "@/lib/names";
import { headline } from "@/lib/score";
import { sfx } from "@/lib/sfx";
import { SLANG, slangAny } from "@/lib/slang";
import { courtShareText, whatsappLink } from "@/lib/share";
import { Suzanne } from "./Suzanne";

/**
 * The Court of the Group Chat. The name is the defendant, the public files
 * statements for the prosecution (red flag) or the defence (green flag), and
 * everyone who voted is the jury.
 */

type Local = {
  /** Statements filed from this browser, kept so they show before the cache catches up. */
  mine: Statement[];
  sustained: string[];
  reported: string[];
};

const EMPTY: Local = { mine: [], sustained: [], reported: [] };
const COURT_EVENT = "rfb:court";
const WITNESS_KEY = "rfb:witness";

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Private mode: it still works, it just will not be remembered.
  }
  window.dispatchEvent(new Event(COURT_EVENT));
}

function subscribe(callback: () => void): () => void {
  window.addEventListener(COURT_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(COURT_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

const SIDES: Record<CourtSide, { emoji: string; team: string; verb: string; opener: string; empty: string }> = {
  red: {
    emoji: "🚩",
    team: "Prosecution",
    verb: "Prosecute",
    opener: "Public Prosecutor, Red Flag Bureau",
    empty: "No allegations from the public yet. Be the first to press charges.",
  },
  green: {
    emoji: "🟢",
    team: "Defence",
    verb: "Defend",
    opener: "Defence Counsel, Red Flag Bureau",
    empty: "Nobody has spoken up for the defence yet. Someone say something nice.",
  },
};

export function Courtroom({
  result,
  pct,
  votes,
  myVote,
  siteUrl,
  voice,
  focus = false,
}: {
  result: NameResult;
  /** Current red-flag percentage. */
  pct: number;
  votes: { red: number; green: number };
  myVote: CourtSide | null;
  siteUrl: string;
  /** True when voice hearings are switched on. */
  voice: boolean;
  /** Open the page scrolled to the courtroom. */
  focus?: boolean;
}) {
  const { slug, display } = result;
  const storageKey = `rfb:c:${slug}`;
  const section = useRef<HTMLElement>(null);

  const [data, setData] = useState<CourtResponse | null>(null);
  const [tab, setTab] = useState<CourtSide | null>(null);
  const [side, setSide] = useState<CourtSide | null>(null);
  const [text, setText] = useState("");
  const [by, setBy] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filed, setFiled] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [bumped, setBumped] = useState<Record<string, number>>({});
  const [opening, setOpening] = useState(false);
  // Coming back from the hearing with the browser's back button can restore
  // this page exactly as it was left, button still saying "opening". Reset it.
  useEffect(() => {
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) setOpening(false);
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const localRaw = useSyncExternalStore(subscribe, () => read(storageKey), () => null);
  const local = useMemo<Local>(() => {
    if (!localRaw) return EMPTY;
    try {
      return { ...EMPTY, ...(JSON.parse(localRaw) as Partial<Local>) };
    } catch {
      return EMPTY;
    }
  }, [localRaw]);
  const savedWitness = useSyncExternalStore(subscribe, () => read(WITNESS_KEY), () => null);

  useEffect(() => {
    let alive = true;
    fetch(`/api/court/${slug}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((body: CourtResponse | null) => {
        if (alive && body && Array.isArray(body.red)) setData(body);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [slug]);

  // The courtroom link ("/court/name", or the older "?court=1") opens straight onto the courtroom.
  useEffect(() => {
    if (focus || new URLSearchParams(window.location.search).get("court") === "1") {
      section.current?.scrollIntoView({ block: "start" });
    }
  }, [focus]);

  const h = headline(pct);
  const jurors = votes.red + votes.green;
  // Until someone picks, show and argue the side that is currently losing: it needs the help.
  const defaultSide: CourtSide = myVote ?? (h.flag === "red" ? "green" : "red");
  const activeTab = tab ?? (h.flag === "red" ? "red" : "green");
  const activeSide = side ?? defaultSide;
  const witness = by ?? savedWitness ?? "";

  const lists = useMemo(() => {
    const build = (which: CourtSide): Statement[] => {
      const server = data?.[which] ?? [];
      const known = new Set(server.map((s) => s.id));
      const own = local.mine.filter((s) => s.side === which && !known.has(s.id));
      return [...own, ...server]
        .filter((s) => !local.reported.includes(s.id))
        .map((s) => ({ ...s, ups: Math.max(s.ups, bumped[s.id] ?? 0) }));
    };
    return { red: build("red"), green: build("green") };
  }, [data, local, bumped]);

  if (data && !data.open) return null;

  const count = (which: CourtSide) => Math.max(data?.counts[which] ?? 0, lists[which].length);
  const openers: Record<CourtSide, string | undefined> = { red: result.red.lines[0], green: result.green.lines[0] };
  const pageUrl = `${siteUrl}/court/${slug}`;

  const save = (next: Partial<Local>) => write(storageKey, JSON.stringify({ ...local, ...next }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    setFiled(false);
    try {
      const response = await fetch(`/api/court/${slug}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ side: activeSide, text, by: witness }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok || !body.statement) {
        setError(body.error ?? "That did not go through. Try again.");
        sfx("quack");
        return;
      }
      const statement = body.statement as Statement;
      save({ mine: [statement, ...local.mine].slice(0, 20) });
      write(WITNESS_KEY, statement.by);
      setBy(null);
      setText("");
      setTab(statement.side);
      setFiled(true);
      // The gavel, then the gallery reacts: boos for an allegation, applause for a defence.
      sfx("gavel");
      sfx(statement.side === "red" ? "gasp" : "clap", 0.4);
      slangAny(statement.side === "red" ? SLANG.objection : SLANG.defence, {
        tone: statement.side === "red" ? "red" : "green",
      });
    } catch {
      setError("No network. The court cannot hear you.");
    } finally {
      setBusy(false);
    }
  };

  const react = async (id: string, action: "sustain" | "report") => {
    if (action === "sustain") {
      if (local.sustained.includes(id)) return;
      save({ sustained: [...local.sustained, id].slice(-200) });
      const current = [...lists.red, ...lists.green].find((s) => s.id === id)?.ups ?? 0;
      setBumped((b) => ({ ...b, [id]: current + 1 }));
    } else {
      save({ reported: [...local.reported, id].slice(-200) });
      setConfirming(null);
    }
    try {
      const response = await fetch(`/api/court/${slug}/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const body = await response.json().catch(() => ({}));
      if (action === "sustain" && typeof body.ups === "number") setBumped((b) => ({ ...b, [id]: body.ups }));
    } catch {
      // The tap is remembered locally; it will simply not count this time.
    }
  };

  const openHearing = async () => {
    if (opening) return;
    setOpening(true);
    setVoiceError(null);
    try {
      const response = await fetch("/api/hearing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: slug }),
      });
      const body = await response.json().catch(() => ({}));
      if (response.ok && typeof body.path === "string") {
        window.location.assign(body.path);
        return;
      }
      setVoiceError(body.error ?? "Could not open a hearing. Try again.");
    } catch {
      setVoiceError("No network. The court cannot hear you.");
    }
    setOpening(false);
  };

  const shown = lists[activeTab];
  const info = SIDES[activeTab];

  return (
    <section ref={section} id="court" className="card scroll-mt-4 overflow-hidden" aria-labelledby="court-heading">
      <header className="border-b-[3px] border-ink bg-ink px-4 pb-3 pt-4 text-cream">
        <p className="font-type text-[0.7rem] uppercase tracking-[0.18em] text-marigold">
          Court of the Group Chat · Case {result.serial}
        </p>
        <h2 id="court-heading" className="mt-1 text-3xl font-extrabold leading-none">
          The People <span className="text-marigold">vs.</span> {display}
        </h2>
        <dl className="mt-3 grid grid-cols-3 gap-2 text-center font-type text-[0.68rem] uppercase leading-tight tracking-wide">
          <div className="rounded-lg border-2 border-cream/30 px-1 py-1.5">
            <dt className="opacity-70">Defendant</dt>
            <dd className="truncate text-sm font-bold normal-case tracking-normal">{display}</dd>
          </div>
          <div className="rounded-lg border-2 border-cream/30 px-1 py-1.5">
            <dt className="opacity-70">Judge</dt>
            <dd className="text-sm font-bold normal-case tracking-normal">Suzanne</dd>
          </div>
          <div className="rounded-lg border-2 border-cream/30 px-1 py-1.5">
            <dt className="opacity-70">Jury</dt>
            <dd className="text-sm font-bold normal-case tracking-normal">
              {jurors.toLocaleString("en-IN")} {jurors === 1 ? "vote" : "votes"}
            </dd>
          </div>
        </dl>
      </header>

      <div className="p-4">
        <div className="flex items-start gap-3">
          <span className="shrink-0">
            <Suzanne size={52} mood="judging" bg="#ffc21a" title="Judge Suzanne" />
          </span>
          <p className="bubble text-base">
            {jurors === 0
              ? "Order, order. Jury abhi khali hai. Upar vote kar aur seat le."
              : `Order, order. Jury says ${h.label}. Ab dono sides ki suno.`}
            <span className="block font-type text-[0.68rem] font-normal uppercase tracking-wider opacity-70">
              {myVote ? `You are on the jury (${myVote === "red" ? "🚩" : "🟢"})` : "Vote above to join the jury"}
            </span>
          </p>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2" role="tablist" aria-label="Sides of the case">
          {(["red", "green"] as const).map((which) => (
            <button
              key={which}
              type="button"
              role="tab"
              aria-selected={activeTab === which}
              className={`court-tab ${activeTab === which ? (which === "red" ? "court-tab-red" : "court-tab-green") : ""}`}
              onClick={() => setTab(which)}
            >
              <span aria-hidden="true">{SIDES[which].emoji}</span> {SIDES[which].team}
              <span className="court-count">{count(which)}</span>
            </button>
          ))}
        </div>

        <ul className="mt-3 flex flex-col gap-2.5" role="tabpanel" aria-label={`${info.team} statements`}>
          {openers[activeTab] && (
            <li className={`court-statement court-opening ${activeTab === "red" ? "court-red" : "court-green"}`}>
              <p className="court-text">{openers[activeTab]}</p>
              <p className="court-by">Opening statement · {info.opener}</p>
            </li>
          )}
          {shown.map((s, i) => {
            const sustained = local.sustained.includes(s.id);
            const own = local.mine.some((m) => m.id === s.id);
            return (
              <li
                key={s.id}
                className={`court-statement rise ${s.side === "red" ? "court-red" : "court-green"}`}
                style={{ animationDelay: `${Math.min(i, 8) * 45}ms` }}
              >
                <p className="court-text">{s.text}</p>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <p className="court-by min-w-0 truncate">
                    {witnessLabel(s.by)}
                    {own ? " (you)" : ""}
                  </p>
                  <div className="flex shrink-0 items-center gap-2">
                    {!own &&
                      (confirming === s.id ? (
                        <button type="button" className="court-link text-flag-red" onClick={() => react(s.id, "report")}>
                          Confirm report
                        </button>
                      ) : (
                        <button type="button" className="court-link" onClick={() => setConfirming(s.id)}>
                          Report
                        </button>
                      ))}
                    <button
                      type="button"
                      data-sfx="tok"
                      className={`court-sustain ${sustained ? "court-sustained" : ""}`}
                      onClick={() => react(s.id, "sustain")}
                      disabled={sustained || own}
                      aria-label={`Sustained: ${s.ups}. ${sustained ? "You agreed." : "Tap to agree."}`}
                    >
                      <span aria-hidden="true">🔨</span> Sustained <b>{s.ups}</b>
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
          {data && shown.length === 0 && <li className="px-1 py-2 text-base">{info.empty}</li>}
          {!data && <li className="h-16 animate-pulse rounded-xl bg-ink/10" aria-hidden="true" />}
        </ul>

        <form onSubmit={submit} className="mt-5 border-t-[3px] border-dashed border-ink/30 pt-4" noValidate>
          <h3 className="text-2xl font-extrabold leading-tight">Take the stand</h3>
          <div className="mt-2 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Which side are you on?">
            {(["red", "green"] as const).map((which) => (
              <button
                key={which}
                type="button"
                role="radio"
                aria-checked={activeSide === which}
                className={`court-tab ${activeSide === which ? (which === "red" ? "court-tab-red" : "court-tab-green") : ""}`}
                onClick={() => setSide(which)}
              >
                <span aria-hidden="true">{SIDES[which].emoji}</span> {SIDES[which].verb}
              </button>
            ))}
          </div>

          <label htmlFor="court-text" className="mt-3 block text-base font-bold">
            {activeSide === "red" ? `Why is ${display} a red flag?` : `Why is ${display} a green flag?`}
          </label>
          <textarea
            id="court-text"
            className="field mt-1 min-h-24 resize-none text-lg leading-snug"
            rows={3}
            maxLength={MAX_STATEMENT}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setFiled(false);
            }}
            placeholder={
              activeSide === "red"
                ? `Every ${display} I know replies 'hmm' and calls it a conversation.`
                : `The one ${display} I know texts 'reached?' and waits for the answer.`
            }
            required
          />
          <p className="mt-0.5 text-right font-type text-xs opacity-70" aria-hidden="true">
            {text.length}/{MAX_STATEMENT}
          </p>

          <label htmlFor="court-by" className="block text-base font-bold">
            Sign as <span className="font-normal opacity-70">(optional)</span>
          </label>
          <input
            id="court-by"
            className="field mt-1"
            type="text"
            inputMode="text"
            autoComplete="given-name"
            autoCapitalize="words"
            maxLength={14}
            value={witness}
            onChange={(e) => setBy(e.target.value)}
            placeholder="Blank = Anonymous"
          />

          <button
            type="submit"
            data-sfx="none"
            className="btn btn-pink mt-3 w-full text-lg"
            disabled={busy || text.trim().length === 0}
          >
            {busy ? "Filing..." : `File for the ${SIDES[activeSide].team.toLowerCase()}`}
          </button>
          {error && (
            <p role="alert" className="mt-2 font-bold text-flag-red">
              {error}
            </p>
          )}
          {filed && (
            <p role="status" className="mt-2 font-bold text-flag-green">
              Filed. The court has it on record.
            </p>
          )}
          <p className="mt-2 text-sm leading-snug opacity-80">
            Talk about the name, not one real person. First name only, and no surnames, numbers, handles or places.
            Signed names are not verified. Statements can be reported and removed.
          </p>
        </form>

        <a
          className="btn btn-whatsapp mt-4 w-full text-base"
          data-sfx="swoosh"
          href={whatsappLink(courtShareText(display, pct, pageUrl))}
          target="_blank"
          rel="noopener noreferrer"
        >
          Summon witnesses on WhatsApp
        </a>

        {voice && (
          <div className="mt-5 rounded-2xl border-[3px] border-ink bg-ink p-4 text-cream">
            <p className="font-type text-[0.7rem] uppercase tracking-[0.18em] text-marigold">New · Voice hearing</p>
            <h3 className="mt-1 text-2xl font-extrabold leading-tight">Argue it out loud</h3>
            <p className="mt-1 text-base leading-snug">
              Open a private voice room for your group: defendant, prosecution, defence and jury. Eight minutes of
              arguments, then a verdict. Link-only, up to 8 people, not recorded.
            </p>
            <button
              type="button"
              data-sfx="pop"
              className="btn btn-pink mt-3 w-full text-lg"
              onClick={openHearing}
              disabled={opening}
            >
              {opening ? "Opening the court..." : "🎙️ Open a voice hearing"}
            </button>
            {voiceError && (
              <p role="alert" className="mt-2 font-bold text-marigold">
                {voiceError}
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
