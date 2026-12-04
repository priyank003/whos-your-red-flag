"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { BoardEntry, BoardResponse } from "@/app/api/leaderboard/route";

const REFRESH_MS = 30_000;

function Row({ entry, rank, flag }: { entry: BoardEntry; rank: number; flag: "red" | "green" }) {
  const value = flag === "red" ? entry.pct : 100 - entry.pct;
  return (
    <li className="rise" style={{ animationDelay: `${(rank - 1) * 40}ms` }}>
      <Link
        href={`/n/${entry.slug}`}
        data-sfx="tap"
        className="flex items-center gap-3 border-b-2 border-dashed border-ink/25 px-1 py-2 last:border-b-0"
      >
        <span className="w-7 shrink-0 text-center text-lg font-extrabold tabular-nums opacity-60">{rank}</span>
        <span className="min-w-0 flex-1 truncate text-xl font-extrabold">{entry.display}</span>
        <span
          className={`shrink-0 rounded-full border-[3px] border-ink px-3 pt-0.5 text-base font-extrabold tabular-nums ${
            flag === "red" ? "bg-[#ff5a5f] text-white" : "bg-[#2ecc71]"
          }`}
        >
          {value}%
        </span>
      </Link>
    </li>
  );
}

function List({
  title,
  note,
  entries,
  flag,
  limit,
}: {
  title: string;
  note: string;
  entries: BoardEntry[] | null;
  flag: "red" | "green";
  limit: number;
}) {
  return (
    <section className="card overflow-hidden">
      <header className={`border-b-[3px] border-ink px-4 pb-2 pt-3 ${flag === "red" ? "bg-pink text-white" : "bg-teal text-white"}`}>
        <h3 className="text-2xl font-extrabold leading-none">
          <span aria-hidden="true">{flag === "red" ? "🚩" : "🟢"}</span> {title}
        </h3>
        <p className="text-sm font-bold opacity-90">{note}</p>
      </header>
      <ol className="px-3 py-1">
        {entries === null
          ? Array.from({ length: limit }, (_, i) => (
              <li key={i} className="my-2 h-9 animate-pulse rounded-lg bg-ink/10" aria-hidden="true" />
            ))
          : entries.slice(0, limit).map((entry, i) => <Row key={entry.slug} entry={entry} rank={i + 1} flag={flag} />)}
        {entries?.length === 0 && <li className="py-4 text-center">Nobody here yet. Suspicious.</li>}
      </ol>
    </section>
  );
}

function Fight({ data }: { data: BoardResponse | null }) {
  if (!data) return <div className="card h-40 animate-pulse" aria-hidden="true" />;
  const { fight, starter } = data;

  if (!fight) {
    return (
      <section className="card bg-cream p-4">
        <p className="ribbon text-xs">Most fought-over name today</p>
        <h3 className="mt-2 text-2xl font-extrabold leading-tight">No fights yet today. Start one.</h3>
        <p className="mt-1 text-base">
          The name with the most evenly split votes lands here. Today&apos;s suggested troublemaker:
        </p>
        <Link href={`/save/${starter.slug}`} className="btn btn-pink mt-3 w-full text-lg">
          Vote on {starter.display}
        </Link>
      </section>
    );
  }

  const total = fight.red + fight.green;
  const redShare = Math.round((fight.red / total) * 100);
  return (
    <section className="card bg-cream p-4">
      <p className="ribbon text-xs">Most fought-over name today</p>
      <h3 className="mt-2 text-4xl font-extrabold leading-none">{fight.display}</h3>
      <div
        className="mt-3 flex h-6 overflow-hidden rounded-full border-[3px] border-ink bg-[#2ecc71]"
        role="img"
        aria-label={`${fight.red} red flag votes and ${fight.green} green flag votes today`}
      >
        <div className="h-full bg-[#ff5a5f]" style={{ width: `${redShare}%` }} />
      </div>
      <p className="mt-1 flex justify-between text-base font-extrabold">
        <span>🚩 {fight.red} today</span>
        <span>{fight.green} today 🟢</span>
      </p>
      <Link href={`/save/${fight.slug}`} className="btn btn-pink mt-3 w-full text-lg">
        Join the fight
      </Link>
    </section>
  );
}

function Trial({ data }: { data: BoardResponse | null }) {
  if (!data) return null;
  const { trial, starter } = data;
  const slug = trial?.slug ?? starter.slug;
  const display = trial?.display ?? starter.display;
  return (
    <section className="card overflow-hidden">
      <header className="border-b-[3px] border-ink bg-ink px-4 pb-2 pt-3 text-cream">
        <p className="font-type text-[0.7rem] uppercase tracking-[0.18em] text-marigold">Court of the Group Chat</p>
        <h3 className="text-2xl font-extrabold leading-tight">
          {trial ? "Most argued case today" : "No cases argued yet today"}
        </h3>
      </header>
      <div className="p-4">
        <p className="text-3xl font-extrabold leading-none">
          The People <span className="text-pink">vs.</span> {display}
        </p>
        <p className="mt-1 text-base">
          {trial
            ? `${trial.count} ${trial.count === 1 ? "statement" : "statements"} filed today. Prosecution and defence are both taking witnesses.`
            : "Court is empty. Open the first case and say why this name is a red flag or a green flag."}
        </p>
        <Link href={`/court/${slug}`} className="btn btn-ink mt-3 w-full text-lg">
          {trial ? "Enter the courtroom" : `Open the case on ${display}`}
        </Link>
      </div>
    </section>
  );
}

export function Leaderboard({ compact = false }: { compact?: boolean }) {
  const [data, setData] = useState<BoardResponse | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/leaderboard")
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((body: BoardResponse) => {
          if (!alive) return;
          setData(body);
          setFailed(false);
        })
        .catch(() => alive && setFailed(true));
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  if (failed && !data) {
    return (
      <p className="card p-4 text-center text-lg font-bold">
        The leaderboard register is out for chai. Refresh in a minute.
      </p>
    );
  }

  const limit = compact ? 5 : 10;
  return (
    <div className="flex flex-col gap-5">
      <Fight data={data} />
      <Trial data={data} />
      <div className="grid gap-5 md:grid-cols-2">
        <List
          title={`Top ${limit} red flags`}
          note="Highest red flag percentage right now"
          entries={data?.red ?? null}
          flag="red"
          limit={limit}
        />
        <List
          title={`Top ${limit} green flags`}
          note="Highest green flag percentage right now"
          entries={data?.green ?? null}
          flag="green"
          limit={limit}
        />
      </div>
      {compact && (
        <Link href="/leaderboard" className="btn btn-ink w-full text-lg">
          See the full leaderboard
        </Link>
      )}
    </div>
  );
}
