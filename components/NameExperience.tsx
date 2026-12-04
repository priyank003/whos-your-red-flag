"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { NameResult } from "@/lib/names";
import { flagOf, headline, shownPct } from "@/lib/score";
import { sfx } from "@/lib/sfx";
import { defendLine, defendShareText, nameShareText, whatsappLink } from "@/lib/share";
import { NameCertificate } from "./Certificate";
import { Courtroom } from "./Courtroom";
import { SLANG, slangAny } from "@/lib/slang";
import { MiniGames } from "./MiniGames";
import { ClockedToast, pickFor, useReveal } from "./Reveal";
import { Suzanne } from "./Suzanne";
import { NameForm } from "./NameForm";
import { Confetti, ShareButtons } from "./Share";

type Side = "red" | "green";
type Counts = { red: number; green: number };
type Stored = Counts & { side: Side };

const VOTE_EVENT = "rfb:vote";
const RED_PIECES = ["🚩", "🚩", "🚨", "🚩"];
const GREEN_PIECES = ["💚", "✨", "🎉", "✨"];

function storageKey(slug: string): string {
  return `rfb:v:${slug}`;
}

function readStored(slug: string): string | null {
  try {
    return window.localStorage.getItem(storageKey(slug));
  } catch {
    return null;
  }
}

function subscribeVotes(callback: () => void): () => void {
  window.addEventListener(VOTE_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(VOTE_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

const noSubscribe = () => () => {};

/** Counts from `from` to `target` over about a second. */
function useCountUp(target: number): number {
  const [value, setValue] = useState(target);
  const current = useRef(0);
  useEffect(() => {
    const from = current.current;
    const started = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - started) / 900);
      const eased = 1 - Math.pow(1 - t, 3);
      current.current = from + (target - from) * eased;
      setValue(Math.round(current.current));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return value;
}

export function NameExperience({
  result,
  siteUrl,
  host,
  voice = false,
  mode = "name",
}: {
  result: NameResult;
  siteUrl: string;
  host: string;
  /** True when voice hearings are switched on. */
  voice?: boolean;
  /** Which part of the page to open on: the certificate, the vote ("save") or the courtroom. */
  mode?: "name" | "save" | "court";
}) {
  const { slug, display, locked } = result;
  const [server, setServer] = useState<Counts | null>(null);
  const [busy, setBusy] = useState<Side | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [burst, setBurst] = useState(0);
  const [pieces, setPieces] = useState(RED_PIECES);
  const [bumps, setBumps] = useState(0);

  // The device's own vote lives in localStorage so the buttons stay locked
  // after a refresh. The server enforces the same rule with a cookie.
  const storedRaw = useSyncExternalStore(subscribeVotes, () => readStored(slug), () => null);
  const stored = useMemo<Stored | null>(() => {
    if (!storedRaw) return null;
    try {
      const parsed = JSON.parse(storedRaw) as Stored;
      return parsed.side === "red" || parsed.side === "green" ? parsed : null;
    } catch {
      return null;
    }
  }, [storedRaw]);

  // The vote-to-save link ("/save/name", or the older "?vote=1") opens straight onto the vote.
  const votedIn = useSyncExternalStore(
    noSubscribe,
    () => new URLSearchParams(window.location.search).get("vote") === "1",
    () => false,
  );

  useEffect(() => {
    if (locked) return;
    let alive = true;
    fetch(`/api/votes/${slug}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: Counts | null) => {
        if (alive && data && typeof data.red === "number") setServer({ red: data.red, green: data.green });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [slug, locked]);

  const counts: Counts = {
    red: Math.max(server?.red ?? 0, stored?.red ?? 0),
    green: Math.max(server?.green ?? 0, stored?.green ?? 0),
  };
  const total = counts.red + counts.green;
  const pct = shownPct(result.base, counts.red, counts.green, locked);
  const flag = flagOf(pct);
  const h = headline(pct);
  const shown = useCountUp(pct);
  const myVote = stored?.side ?? null;

  // If this name was just typed in, play the reveal and answer the guess from
  // the loading screen. The guess is judged against the certificate on screen.
  // The bigger the verdict, the bigger the sound.
  const opening = result.base;
  const outcome = useReveal(
    slug,
    locked
      ? "choir sparkle"
      : opening >= 85
        ? "doom scream"
        : opening >= 50
          ? pickFor(slug, ["boom gasp", "pipe", "glass gasp", "sting", "thwack gasp"])
          : opening <= 15
            ? "choir yay"
            : pickFor(slug, ["sparkle yay", "ding clap", "sparkle"]),
    (choice) => choice === flag,
    locked
      ? undefined
      : opening >= 85
        ? { words: SLANG.veryRed, tone: "red" }
        : opening >= 50
          ? { words: SLANG.red, tone: "red" }
          : opening <= 15
            ? { words: SLANG.veryGreen, tone: "green" }
            : { words: SLANG.green, tone: "green" },
  );

  // A little celebration when a green certificate first appears.
  const openedGreen = useRef(flagOf(result.base) === "green");
  useEffect(() => {
    if (!openedGreen.current) return;
    const timer = setTimeout(() => {
      setPieces(GREEN_PIECES);
      setBurst((b) => b + 1);
    }, 1500);
    return () => clearTimeout(timer);
  }, []);

  const vote = async (side: Side) => {
    if (busy || myVote || locked) return;
    setBusy(side);
    setError(null);
    try {
      const response = await fetch("/api/vote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: slug, side }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error ?? "That vote did not go through. Try again.");
        sfx("quack");
        return;
      }
      const next: Stored = { side, red: data.red, green: data.green };
      try {
        window.localStorage.setItem(storageKey(slug), JSON.stringify(next));
      } catch {
        // Private mode: the vote still counted, the buttons just will not remember.
      }
      setServer({ red: data.red, green: data.green });
      window.dispatchEvent(new Event(VOTE_EVENT));
      if (data.status === "ok") {
        setPieces(side === "red" ? RED_PIECES : GREEN_PIECES);
        setBurst((b) => b + 1);
        setBumps((b) => b + 1);
        sfx(side === "red" ? "slap" : "ding");
        slangAny(side === "red" ? SLANG.voteRed : SLANG.voteGreen, { tone: side === "red" ? "red" : "green" });
      } else {
        sfx("bonk");
        slangAny(SLANG.already, { tone: "ink" });
      }
    } catch {
      setError("No network. The bureau cannot hear you.");
      sfx("bonk");
    } finally {
      setBusy(null);
    }
  };

  const defend = mode === "save" || votedIn;
  const pageUrl = `${siteUrl}/n/${slug}`;
  const voteUrl = `${siteUrl}/save/${slug}`;
  const redShare = total === 0 ? 50 : Math.round((counts.red / total) * 100);

  const votePanel = (
    <section
      id="vote"
      className={`card p-4 ${defend && !myVote ? "pulse-ring" : ""}`}
      aria-labelledby="vote-heading"
    >
      {defend && !myVote && !locked && (
        <p className="ribbon mb-3 text-xs">You have been summoned to vote</p>
      )}
      <h2 id="vote-heading" className="text-2xl font-extrabold leading-tight">
        {locked
          ? "This file is sealed"
          : myVote
            ? `You voted ${myVote === "red" ? "🚩 red flag" : "🟢 green flag"}`
            : defend
              ? `${display} is at ${h.label}. What do you say?`
              : `Is ${display} a red flag or a green flag?`}
      </h2>

      {locked ? (
        <p className="mt-1 text-base">Some verdicts are above the public&apos;s clearance. No voting on this one.</p>
      ) : (
        <>
          {!myVote && (
            <div className="mt-3 grid grid-cols-2 gap-3">
              <button
                type="button"
                data-sfx="none"
                className="btn btn-red whitespace-nowrap px-2 text-lg"
                onClick={() => vote("red")}
                disabled={Boolean(busy)}
              >
                <span aria-hidden="true">🚩</span> Red flag
              </button>
              <button
                type="button"
                data-sfx="none"
                className="btn btn-green whitespace-nowrap px-2 text-lg"
                onClick={() => vote("green")}
                disabled={Boolean(busy)}
              >
                <span aria-hidden="true">🟢</span> Green flag
              </button>
            </div>
          )}

          {total > 0 && (
            <div className="mt-3">
              <div
                className="flex h-5 overflow-hidden rounded-full border-[3px] border-ink bg-[#2ecc71]"
                role="img"
                aria-label={`${counts.red} red flag votes, ${counts.green} green flag votes`}
              >
                <div className="h-full bg-[#ff5a5f] transition-[width] duration-700" style={{ width: `${redShare}%` }} />
              </div>
              <p className="mt-1 flex justify-between text-sm font-bold">
                <span>🚩 {counts.red.toLocaleString("en-IN")}</span>
                <span>{counts.green.toLocaleString("en-IN")} 🟢</span>
              </p>
            </div>
          )}

          <p className="mt-2 text-base">
            {myVote
              ? "Noted in the register. Every vote moves the percentage on the certificate."
              : total === 0
                ? "No public votes yet. The bureau's opening verdict stands until someone objects."
                : "One vote per device. Every vote moves the percentage on the certificate."}
          </p>
          {error && (
            <p role="alert" className="mt-2 font-bold text-flag-red">
              {error}
            </p>
          )}
        </>
      )}
    </section>
  );

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-6">
      <Confetti burst={burst} pieces={pieces} />
      <ClockedToast outcome={outcome} />

      {defend && votePanel}

      <NameCertificate result={result} pct={pct} shown={shown} host={host} bump={bumps} />

      {!defend && votePanel}

      <section className="card p-4" aria-labelledby="share-heading">
        <h2 id="share-heading" className="mb-3 text-2xl font-extrabold leading-tight">
          Send this to {display}
        </h2>
        <ShareButtons
          text={nameShareText(display, pct, pageUrl)}
          url={pageUrl}
          storyUrl={`/og/n/${slug}?fmt=story&v=${total}`}
          storyName={`${slug}-whos-your-red-flag`}
        />
      </section>

      {!locked && <MiniGames display={display} url={pageUrl} suggested={(myVote ?? flag) === "red" ? "box" : "love"} />}

      {!locked && <Courtroom key={slug} result={result} pct={pct} votes={counts} myVote={myVote} siteUrl={siteUrl} voice={voice} focus={mode === "court"} />}

      {!locked && (
        <section className="card flex items-start gap-3 bg-pink p-4 text-white" aria-labelledby="defend-heading">
          <span className="shrink-0">
            <Suzanne size={56} mood={flag === "red" ? "shook" : "happy"} bg="#ffc21a" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="defend-heading" className="text-xl font-extrabold leading-tight">
              {defendLine(display, pct, result.pronoun)}
            </h2>
            <p className="mb-3 mt-1 text-base">Send the voting link to the group. It opens straight on the vote.</p>
            <a
              className="btn w-full text-base"
              href={whatsappLink(defendShareText(display, pct, result.pronoun, voteUrl))}
              target="_blank"
              rel="noopener noreferrer"
            >
              {flag === "red" ? "Call for backup on WhatsApp" : "Rally the voters on WhatsApp"}
            </a>
          </div>
        </section>
      )}

      <section className="card p-4" aria-labelledby="again-heading">
        <h2 id="again-heading" className="mb-2 text-2xl font-extrabold leading-tight">
          Check another name
        </h2>
        <NameForm id="again" cta="Check" />
        <p className="mt-4 text-base">
          Or test a couple:{" "}
          <Link href="/jodi" className="font-extrabold underline decoration-pink decoration-4 underline-offset-2">
            get a Jodi Report
          </Link>
        </p>
      </section>

      <p className="text-center text-sm">
        Think this roast crossed a line?{" "}
        <Link href={`/report?name=${slug}`} className="font-bold underline">
          Report it
        </Link>
      </p>
    </div>
  );
}
