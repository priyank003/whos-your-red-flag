"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { DayStats, ErrorEntry } from "@/lib/stats";

type Stats = { days: DayStats[]; errors: ErrorEntry[]; voice: { month: string; used: number; budget: number } | null };

const COLUMNS: [key: string, label: string][] = [
  ["visitors", "Visitors"],
  ["visit", "Visits"],
  ["check", "Names checked"],
  ["jodi", "Jodi reports"],
  ["votes", "Votes"],
  ["share", "Shares"],
  ["rank", "Rank searches"],
  ["games", "Games played"],
  ["statement", "Court statements"],
  ["hearing", "Hearings"],
  ["report", "Reports"],
  ["errors", "Errors"],
];

function cell(day: DayStats, key: string): number {
  const c = day.counts;
  if (key === "visitors") return day.visitors;
  if (key === "votes") return (c.vote_red ?? 0) + (c.vote_green ?? 0);
  if (key === "games") return (c.game_box ?? 0) + (c.game_love ?? 0);
  if (key === "errors") return (c.error_client ?? 0) + (c.error_server ?? 0);
  return c[key] ?? 0;
}

const KEY_STORE = "rfb:stats-key";

/** The owner's view of the numbers. The key is typed here and kept for this tab only. */
export function StatsDesk() {
  const [key, setKey] = useState("");
  const [stats, setStats] = useState<Stats | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (value: string) => {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/stats", { headers: { "x-stats-key": value }, cache: "no-store" });
      if (!response.ok) {
        setStats(null);
        setMessage(response.status === 404 ? "Wrong key, or no key has been set up." : "Could not read the numbers. Try again.");
        return;
      }
      setStats((await response.json()) as Stats);
      try {
        window.sessionStorage.setItem(KEY_STORE, value);
      } catch {
        // Private mode: the key is asked for again next time.
      }
    } catch {
      setMessage("No network.");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const saved = window.sessionStorage.getItem(KEY_STORE);
        if (saved) {
          setKey(saved);
          void load(saved);
        }
      } catch {
        // Nothing saved.
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (key.trim()) void load(key.trim());
  };

  const today = stats?.days[0];
  const week = stats?.days.slice(0, 7) ?? [];
  const sum = (k: string) => week.reduce((total, day) => total + cell(day, k), 0);

  return (
    <div className="mt-5 flex flex-col gap-5 pb-10">
      <form onSubmit={submit} className="card flex flex-col gap-2 p-4 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1">
          <label htmlFor="stats-key" className="mb-1 block text-sm font-extrabold uppercase tracking-wider">
            Staff key
          </label>
          <input
            id="stats-key"
            type="password"
            className="field w-full"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            autoComplete="off"
          />
        </div>
        <button type="submit" data-sfx="none" className="btn btn-ink shrink-0 text-lg" disabled={busy}>
          {busy ? "Opening" : stats ? "Refresh" : "Open the register"}
        </button>
      </form>
      {message && (
        <p role="alert" className="card p-3 text-base font-bold">
          {message}
        </p>
      )}

      {stats && today && (
        <>
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Today and the last 7 days">
            {(["visitors", "check", "votes", "share"] as const).map((k) => (
              <div key={k} className="card p-3">
                <p className="text-sm font-extrabold uppercase tracking-wider opacity-70">
                  {COLUMNS.find(([name]) => name === k)?.[1]}
                </p>
                <p className="text-4xl font-extrabold leading-none tabular-nums">{cell(today, k)}</p>
                <p className="text-sm font-bold">today · {sum(k)} in 7 days</p>
              </div>
            ))}
          </section>

          {stats.voice && (
            <section className="card p-4" aria-labelledby="voice-heading">
              <h2 id="voice-heading" className="text-xl font-extrabold">
                Voice minutes, {stats.voice.month}
              </h2>
              <div className="mt-2 h-5 overflow-hidden rounded-full border-[3px] border-ink bg-cream">
                <div
                  className={`h-full ${stats.voice.used >= stats.voice.budget * 0.8 ? "bg-pink" : "bg-teal"}`}
                  style={{ width: `${Math.min(100, (stats.voice.used / Math.max(1, stats.voice.budget)) * 100)}%` }}
                />
              </div>
              <p className="mt-1 text-base font-bold tabular-nums">
                {stats.voice.used} of {stats.voice.budget} used or set aside
              </p>
              <p className="text-sm">
                Hearings stop opening when a new one would not fit. A hearing in progress holds 240 minutes until it
                ends, then gives back what it did not use.
              </p>
            </section>
          )}

          <section className="card overflow-hidden" aria-labelledby="daily-heading">
            <h2 id="daily-heading" className="border-b-[3px] border-ink bg-ink px-4 py-2 text-xl font-extrabold text-cream">
              Day by day (Indian time)
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[52rem] text-left text-sm tabular-nums">
                <thead>
                  <tr>
                    <th className="px-3 py-2">Day</th>
                    {COLUMNS.map(([k, label]) => (
                      <th key={k} className="px-2 py-2 text-right">
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {stats.days.map((day) => (
                    <tr key={day.day} className="border-t border-ink/15">
                      <td className="whitespace-nowrap px-3 py-1.5 font-bold">{day.day}</td>
                      {COLUMNS.map(([k]) => (
                        <td key={k} className="px-2 py-1.5 text-right">
                          {cell(day, k) || "·"}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card overflow-hidden" aria-labelledby="errors-heading">
            <h2 id="errors-heading" className="border-b-[3px] border-ink bg-ink px-4 py-2 text-xl font-extrabold text-cream">
              Latest errors
            </h2>
            {stats.errors.length === 0 ? (
              <p className="p-4 text-base">None recorded. Suspiciously well behaved.</p>
            ) : (
              <ul className="divide-y divide-ink/15">
                {stats.errors.map((e, i) => (
                  <li key={`${e.at}-${i}`} className="px-4 py-2 text-sm">
                    <p className="font-bold">
                      <span className="mr-2 rounded bg-ink px-1.5 py-0.5 text-xs uppercase text-cream">{e.where}</span>
                      {e.message}
                    </p>
                    <p className="break-words opacity-75">
                      {new Date(e.at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} · {e.path}
                      {e.detail ? ` · ${e.detail}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
