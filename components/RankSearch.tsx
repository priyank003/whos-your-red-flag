"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { RankResponse } from "@/app/api/rank/[name]/route";
import { sfx, sfxAny } from "@/lib/sfx";
import { rankShareText, whatsappLink } from "@/lib/share";
import { SLANG, slangAny } from "@/lib/slang";
import { track } from "@/lib/track";
import { validateName } from "@/lib/validate";
import { Suzanne } from "./Suzanne";

/** Suzanne's comment on a rank. Dating-file humour only, same rules as every other line. */
function remark(result: Extract<RankResponse, { status: "ranked" | "unlisted" }>): string {
  const { rank, of, flag } = result;
  const top = rank / Math.max(1, of);
  if (flag === "red") {
    if (rank === 1) return "Number one. The final boss of red flags.";
    if (rank <= 3) return "Podium finish. Nobody is clapping.";
    if (rank <= 10) return "Top 10 red flag. Famous for the wrong reasons.";
    if (top <= 0.25) return "Senior management of red flags.";
    if (top <= 0.6) return "Mid-table red flag. Not even good at being bad.";
    return "Barely red. One good morning text from switching sides.";
  }
  if (rank === 1) return "Number one green flag. Suspiciously perfect.";
  if (rank <= 3) return "Podium green flag. Mummy approves already.";
  if (rank <= 10) return "Top 10 green flag. Protect at all costs.";
  if (top <= 0.25) return "Solid green. Replies on time and everything.";
  if (top <= 0.6) return "Green, but quietly. No announcements made.";
  return "Green by a whisker. One late reply from the other list.";
}

type State =
  | { phase: "idle" }
  | { phase: "busy" }
  | { phase: "error"; message: string }
  | { phase: "done"; result: RankResponse };

/**
 * "Where does my name rank?" on the leaderboard. A link such as
 * /leaderboard?name=kabir opens with that name already looked up, which is
 * what the share button sends.
 */
export function RankSearch() {
  const [value, setValue] = useState("");
  const [state, setState] = useState<State>({ phase: "idle" });
  const [rejections, setRejections] = useState(0);
  const [origin, setOrigin] = useState("");
  const latest = useRef(0);

  const lookUp = useCallback(async (slug: string, loud: boolean) => {
    const id = ++latest.current;
    setState({ phase: "busy" });
    try {
      const response = await fetch(`/api/rank/${slug}`);
      if (id !== latest.current) return;
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        setState({ phase: "error", message: body.error ?? "The rankings register is out for chai. Try again." });
        if (loud) sfx("quack");
        return;
      }
      const result = (await response.json()) as RankResponse;
      setState({ phase: "done", result });
      if (!loud) return;
      if (result.status === "sealed") sfx("sparkle");
      else if (result.status === "unlisted") sfx("crickets");
      else if (result.rank <= 10) {
        sfx(result.flag === "red" ? "boom" : "choir");
        slangAny(result.flag === "red" ? SLANG.topRank : SLANG.topGreen, { tone: result.flag === "red" ? "red" : "green" });
      }
      else sfx(result.flag === "red" ? "thwack" : "ding");
    } catch {
      if (id === latest.current) setState({ phase: "error", message: "No network. Even Suzanne cannot rank offline." });
    }
  }, []);

  // A shared link arrives with the name in it: show that rank straight away, silently.
  useEffect(() => {
    const timer = setTimeout(() => {
      setOrigin(window.location.origin);
      const given = new URLSearchParams(window.location.search).get("name");
      const parsed = given ? validateName(given) : null;
      if (parsed?.ok) {
        setValue(parsed.slug.charAt(0).toUpperCase() + parsed.slug.slice(1));
        void lookUp(parsed.slug, false);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [lookUp]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = validateName(value);
    if (!parsed.ok) {
      setState({ phase: "error", message: parsed.error });
      setRejections((n) => n + 1);
      sfxAny(["quack", "bonk", "honk", "boing"]);
      slangAny(SLANG.reject, { tone: "gold", top: 20 });
      return;
    }
    track("rank");
    void lookUp(parsed.slug, true);
  };

  const shake = rejections === 0 ? "" : rejections % 2 ? "shake-a" : "shake-b";
  const result = state.phase === "done" ? state.result : null;

  return (
    <section className="card bg-marigold p-4" aria-labelledby="rank-heading">
      <h2 id="rank-heading" className="text-2xl font-extrabold leading-tight">
        Where does your name rank?
      </h2>
      <p className="text-base">Yours, your ex&apos;s, your situationship&apos;s. First name only.</p>
      <form onSubmit={submit} noValidate className={`mt-3 flex gap-2 ${shake}`}>
        <label htmlFor="rank-name" className="sr-only">
          First name to look up
        </label>
        <input
          id="rank-name"
          className="field min-w-0 flex-1"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            sfx("key");
            if (state.phase === "error") setState({ phase: "idle" });
          }}
          placeholder="e.g. Kabir"
          autoComplete="off"
          autoCapitalize="words"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
          maxLength={24}
          aria-invalid={state.phase === "error"}
          aria-describedby={state.phase === "error" ? "rank-error" : undefined}
        />
        <button type="submit" data-sfx="none" className="btn btn-ink shrink-0 text-lg" disabled={state.phase === "busy"}>
          {state.phase === "busy" ? "Checking" : "Find rank"}
        </button>
      </form>

      {state.phase === "error" && (
        <p id="rank-error" role="alert" className="pop-in mt-3 flex items-start gap-2 text-left">
          <span className="shrink-0">
            <Suzanne size={40} mood="shook" />
          </span>
          <span className="bubble text-base">{state.message}</span>
        </p>
      )}

      {result && (
        <div key={result.slug} className="rank-result pop-in mt-4" role="status">
          {result.status === "sealed" ? (
            <>
              <p className="rank-number">∞</p>
              <p className="text-xl font-extrabold leading-tight">{result.display} is above rankings.</p>
              <p className="text-base">This file is sealed by the bureau. No votes, no rank, no questions.</p>
            </>
          ) : (
            <>
              <p className="font-type text-xs uppercase tracking-[0.18em]">
                {result.status === "ranked" ? "Current standing" : "Not on the board yet"}
              </p>
              <p className="flex items-end gap-2">
                <span className={`rank-number ${result.flag === "red" ? "text-pink" : "text-teal"}`}>
                  #{result.rank}
                </span>
                <span className="pb-2 text-base font-extrabold leading-tight">
                  of {result.of} {result.flag} flag names
                </span>
              </p>
              <p className="text-2xl font-extrabold leading-tight">
                {result.display}:{" "}
                {result.flag === "red" ? `${result.pct}% red flag` : `${100 - result.pct}% green flag`}{" "}
                <span aria-hidden="true">{result.flag === "red" ? "🚩" : "🟢"}</span>
              </p>
              <p className="mt-1 text-base">
                {result.status === "ranked"
                  ? remark(result)
                  : `That is where ${result.display} would land. ${result.need} more ${
                      result.need === 1 ? "vote" : "votes"
                    } and the rank becomes official.`}
              </p>
            </>
          )}
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <Link href={`/n/${result.slug}`} className="btn btn-pink flex-1 text-base">
              {result.status === "unlisted" ? `Vote on ${result.display}` : "Open the certificate"}
            </Link>
            {result.status === "ranked" && (
              <a
                className="btn flex-1 text-base"
                data-sfx="swoosh"
                target="_blank"
                rel="noopener noreferrer"
                href={whatsappLink(
                  rankShareText(
                    result.display,
                    result.rank,
                    result.flag,
                    result.pct,
                    `${origin}/leaderboard?name=${result.slug}`,
                  ),
                )}
              >
                Send the rank
              </a>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
