"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Room } from "livekit-client";
import {
  canSpeak,
  canVote,
  MAX_SEATS,
  ROLE_SEATS,
  ROLES,
  timesOf,
  verdictOf,
  type HearingRole,
  type HearingSeat,
  type HearingState,
} from "@/lib/hearing";
import { sfx, type SfxName } from "@/lib/sfx";
import { SLANG, slangAny } from "@/lib/slang";
import { hearingInviteText, hearingVerdictText, whatsappLink } from "@/lib/share";
import { ShareButtons } from "./Share";
import { Suzanne } from "./Suzanne";

/**
 * A private voice hearing. Friends join from a shared link, take a seat as
 * defendant, prosecution, defence or jury, argue for a few minutes, vote, and
 * get a verdict. Audio runs through LiveKit; nothing is recorded.
 *
 * The server owns the facts (seats, start time, votes). Browsers work out the
 * current phase from those times and nudge each other to re-read them with a
 * small "sync" message whenever something changes.
 */

type Person = { identity: string; name: string; role: HearingRole; speaking: boolean; micOn: boolean; local: boolean };
type Reaction = { key: number; emoji: string; left: number };
type Signal = { t: "sync" } | { t: "order" } | { t: "react"; e: string };

const REACTIONS = ["🚩", "🟢", "😂", "🙄", "👏"];
/** Each reaction has its own sound, heard by everyone in the room. */
const REACTION_SOUNDS: Record<string, SfxName> = { "🚩": "honk", "🟢": "ding", "😂": "laugh", "🙄": "crickets", "👏": "clap" };
const SAFETY_POLL_MS = 30_000;
const noSubscribe = () => () => {};

function clockText(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

function roleOf(value: string | undefined): HearingRole {
  return value === "defendant" || value === "prosecution" || value === "defence" ? value : "jury";
}

/** Two dull knocks: the judge's gavel. Made on the spot, so there is no sound file to load. */
function knock(audio: AudioContext | null): void {
  if (!audio) return;
  for (const delay of [0, 0.19]) {
    const start = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(190, start);
    osc.frequency.exponentialRampToValueAtTime(55, start + 0.11);
    gain.gain.setValueAtTime(0.5, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.14);
    osc.connect(gain).connect(audio.destination);
    osc.start(start);
    osc.stop(start + 0.16);
  }
}

function PersonChip({ person, onRemove }: { person: Person; onRemove?: () => void }) {
  return (
    <li className={`hearing-person ${person.speaking ? "hearing-speaking" : ""}`}>
      <span className="hearing-avatar" aria-hidden="true">
        {person.name.charAt(0).toUpperCase()}
      </span>
      <span className="min-w-0 flex-1 truncate">
        {person.name}
        {person.local ? " (you)" : ""}
      </span>
      {canSpeak(person.role) && (
        <span aria-label={person.micOn ? "Mic on" : "Muted"} className={person.micOn ? "" : "opacity-40"}>
          {person.micOn ? "🎙️" : "🔇"}
        </span>
      )}
      {onRemove && (
        <button
          type="button"
          className="hearing-remove"
          onClick={onRemove}
          aria-label={`Remove ${person.name} from the hearing`}
        >
          ✕
        </button>
      )}
    </li>
  );
}

export function HearingRoom({ initial, siteUrl }: { initial: HearingState; siteUrl: string }) {
  const { id, slug, display } = initial;
  const [state, setState] = useState(initial);
  const [you, setYou] = useState<string | null>(null);
  const [now, setNow] = useState(initial.now);
  const offset = useRef(0);

  const [role, setRole] = useState<HearingRole | null>(null);
  const [by, setBy] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [seat, setSeat] = useState<HearingSeat | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [micOn, setMicOn] = useState(false);
  const [micBlocked, setMicBlocked] = useState(false);
  const [needsTap, setNeedsTap] = useState(false);
  const [removed, setRemoved] = useState(false);
  const [myVote, setMyVote] = useState<"red" | "green" | null>(null);
  const [order, setOrder] = useState(0);
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [copied, setCopied] = useState(false);

  const room = useRef<Room | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const sink = useRef<HTMLDivElement>(null);
  const reactionKey = useRef(0);
  const lastOrder = useRef(0);

  const micSupported = useSyncExternalStore(
    noSubscribe,
    () => Boolean(navigator.mediaDevices?.getUserMedia),
    () => true,
  );

  const accept = useCallback((body: { state?: HearingState; you?: string | null }) => {
    if (!body.state) return;
    offset.current = body.state.now - Date.now();
    setState(body.state);
    if (body.you !== undefined) setYou(body.you);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch(`/api/hearing/${id}`, { cache: "no-store" });
      if (response.ok) accept(await response.json());
    } catch {
      // Offline for a moment; the next refresh will catch up.
    }
  }, [id, accept]);

  const times = timesOf(state, now);
  const { phase } = times;
  const over = phase === "closed" || phase === "expired";

  // The clock. Phases are worked out from server times plus this tick.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now() + offset.current), 250);
    return () => clearInterval(timer);
  }, []);

  // Re-read the paperwork on arrival, whenever the phase turns over, and now and then as a safety net.
  useEffect(() => {
    const first = setTimeout(() => void refresh(), 0);
    const timer = over ? null : setInterval(() => void refresh(), SAFETY_POLL_MS);
    return () => {
      clearTimeout(first);
      if (timer) clearInterval(timer);
    };
  }, [refresh, phase, over]);

  // The result can lag the clock by a moment. Ask again until it is there.
  useEffect(() => {
    if ((phase !== "verdict" && phase !== "closed") || state.result || state.startedAt === null) return;
    const timer = setTimeout(() => void refresh(), 1200);
    return () => clearTimeout(timer);
  }, [phase, state, refresh]);

  // The verdict lands with a sting, once, for whoever is in the room to hear it.
  const announced = useRef(false);
  useEffect(() => {
    if (!state.result || announced.current) return;
    announced.current = true;
    const verdict = verdictOf(state.result);
    sfx("gavel");
    sfx(verdict === "red" ? "doom" : verdict === "green" ? "yay" : "crickets", 0.5);
    slangAny(verdict === "red" ? SLANG.guilty : verdict === "green" ? SLANG.notGuilty : SLANG.hung, {
      tone: verdict === "red" ? "red" : verdict === "green" ? "green" : "gold",
      move: "slam",
      delay: 0.5,
    });
  }, [state.result]);

  // A ring bell when arguments begin. Round one.
  const rang = useRef(false);
  useEffect(() => {
    if (phase !== "arguments" || rang.current) return;
    rang.current = true;
    sfx("bell");
  }, [phase]);

  // When the hearing closes, hang up.
  useEffect(() => {
    if (over) void room.current?.disconnect();
  }, [over]);

  useEffect(
    () => () => {
      void room.current?.disconnect();
      void audio.current?.close();
    },
    [],
  );

  const float = useCallback((emoji: string) => {
    const key = ++reactionKey.current;
    setReactions((list) => [...list.slice(-11), { key, emoji, left: 8 + Math.random() * 78 }]);
    const sound = REACTION_SOUNDS[emoji];
    if (sound) sfx(sound);
    setTimeout(() => setReactions((list) => list.filter((r) => r.key !== key)), 1900);
  }, []);

  const callOrder = useCallback(() => {
    knock(audio.current);
    navigator.vibrate?.(120);
    setOrder((n) => n + 1);
    setTimeout(() => setOrder((n) => Math.max(0, n - 1)), 1600);
  }, []);

  const receive = useCallback(
    (signal: Signal) => {
      if (signal.t === "sync") void refresh();
      else if (signal.t === "order") callOrder();
      else if (signal.t === "react" && REACTIONS.includes(signal.e)) float(signal.e);
    },
    [refresh, callOrder, float],
  );

  const send = useCallback((signal: Signal) => {
    const local = room.current?.localParticipant;
    if (!local) return;
    void local
      .publishData(new TextEncoder().encode(JSON.stringify(signal)), { reliable: true, topic: "rfb" })
      .catch(() => {});
  }, []);

  const act = async (action: string, extra: Record<string, unknown> = {}) => {
    setError(null);
    try {
      const response = await fetch(`/api/hearing/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...extra }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(body.error ?? "That did not go through. Try again.");
        return null;
      }
      accept(body);
      send({ t: "sync" });
      return body as { token?: string; url?: string; seat?: HearingSeat };
    } catch {
      setError("No network. The court cannot hear you.");
      return null;
    }
  };

  const join = async (asRole: HearingRole | null) => {
    if (busy || !asRole) return;
    setBusy(true);
    // Created inside the tap so the browser lets it make sound later.
    try {
      audio.current ??= new AudioContext();
    } catch {
      audio.current = null;
    }
    // Ask for the microphone now, while this is still the person's own tap.
    // iPhones only show the permission prompt reliably from a direct tap; asked
    // later, after the network calls, the request can be dropped silently and
    // the person sits in the room muted. The stream is held until the voice
    // room has its own, then released.
    const primed: Promise<MediaStream | null> =
      canSpeak(asRole) && navigator.mediaDevices?.getUserMedia
        ? navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => null)
        : Promise.resolve(null);
    const release = () => void primed.then((stream) => stream?.getTracks().forEach((track) => track.stop()));

    const pass = await act("join", { role: asRole, by });
    if (!pass?.token || !pass.url || !pass.seat) {
      release();
      setBusy(false);
      return;
    }
    try {
      const lk = await import("livekit-client");
      const live = new lk.Room({
        audioCaptureDefaults: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });

      const sync = () => {
        const list = [live.localParticipant, ...live.remoteParticipants.values()].map((p) => ({
          identity: p.identity,
          name: p.name || "Anonymous",
          role: roleOf(p.attributes.role),
          speaking: p.isSpeaking,
          micOn: p.isMicrophoneEnabled,
          local: p === live.localParticipant,
        }));
        setPeople(list);
        setMicOn(live.localParticipant.isMicrophoneEnabled);
      };

      live
        .on(lk.RoomEvent.TrackSubscribed, (track) => {
          if (track.kind === lk.Track.Kind.Audio) sink.current?.appendChild(track.attach());
        })
        .on(lk.RoomEvent.TrackUnsubscribed, (track) => track.detach().forEach((element) => element.remove()))
        .on(lk.RoomEvent.ParticipantConnected, () => {
          sync();
          void refresh();
        })
        .on(lk.RoomEvent.ParticipantDisconnected, sync)
        .on(lk.RoomEvent.ActiveSpeakersChanged, sync)
        .on(lk.RoomEvent.TrackMuted, sync)
        .on(lk.RoomEvent.TrackUnmuted, sync)
        .on(lk.RoomEvent.TrackPublished, sync)
        .on(lk.RoomEvent.LocalTrackPublished, sync)
        .on(lk.RoomEvent.LocalTrackUnpublished, sync)
        .on(lk.RoomEvent.AudioPlaybackStatusChanged, () => setNeedsTap(!live.canPlaybackAudio))
        .on(lk.RoomEvent.DataReceived, (payload, _from, _kind, topic) => {
          if (topic !== "rfb") return;
          try {
            receive(JSON.parse(new TextDecoder().decode(payload)) as Signal);
          } catch {
            // Not one of ours.
          }
        })
        .on(lk.RoomEvent.Disconnected, (reason) => {
          if (reason === lk.DisconnectReason.PARTICIPANT_REMOVED) setRemoved(true);
          room.current = null;
          setSeat(null);
          setPeople([]);
          setMicOn(false);
        });

      await live.connect(pass.url, pass.token);
      room.current = live;
      setSeat(pass.seat);
      sync();
      send({ t: "sync" });
      // Neither of these may hold up the room: a browser can sit on a
      // permission prompt for as long as the person takes to answer it.
      void live
        .startAudio()
        .catch(() => {})
        .then(() => setNeedsTap(!live.canPlaybackAudio));
      if (canSpeak(pass.seat.role)) {
        void primed
          .then((stream) => {
            if (!stream) throw new Error("microphone refused");
            return live.localParticipant.setMicrophoneEnabled(true);
          })
          .catch(() => setMicBlocked(true))
          .then(() => {
            release();
            sync();
          });
      } else {
        release();
      }
    } catch {
      setError("Could not connect to the voice room. Check your network and try again.");
      release();
      void room.current?.disconnect();
    } finally {
      setBusy(false);
    }
  };

  const toggleMic = async () => {
    const local = room.current?.localParticipant;
    if (!local) return;
    try {
      await local.setMicrophoneEnabled(!local.isMicrophoneEnabled);
      setMicBlocked(false);
    } catch {
      setMicBlocked(true);
    }
    setMicOn(local.isMicrophoneEnabled);
  };

  const pressOrder = () => {
    const stamp = Date.now();
    if (stamp - lastOrder.current < 4000) return;
    lastOrder.current = stamp;
    callOrder();
    send({ t: "order" });
  };

  const react = (emoji: string) => {
    float(emoji);
    send({ t: "react", e: emoji });
  };

  const vote = async (side: "red" | "green") => {
    if (await act("vote", { side })) setMyVote(side);
  };

  const pageUrl = `${siteUrl}/hearing/${slug}/${id}`;
  const namePath = `/n/${slug}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(pageUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      // Clipboard blocked: the WhatsApp button still works.
    }
  };

  const seatsLeft = (which: HearingRole) => {
    const total = MAX_SEATS - state.seats.length;
    if (which === "jury") return Math.max(0, total);
    return Math.max(0, Math.min(total, ROLE_SEATS[which] - state.seats.filter((s) => s.role === which).length));
  };
  const mine = you ? state.seats.find((s) => s.identity === you) : undefined;
  const isOpener = Boolean(seat && seat.identity === state.opener);
  const voters = state.seats.filter((s) => canVote(s.role)).length;
  const verdict = state.result ? verdictOf(state.result) : null;
  const remaining = times.endsAt - now;

  const phaseLabel: Record<typeof phase, string> = {
    lobby: "Waiting room",
    arguments: "Arguments",
    voting: "Jury is voting",
    verdict: "Verdict",
    closed: "Court adjourned",
    expired: "Hearing expired",
  };

  const group = (which: HearingRole) => people.filter((p) => p.role === which);

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-5">
      <div ref={sink} hidden />

      <section className="card overflow-hidden" aria-labelledby="hearing-heading">
        <header className="relative border-b-[3px] border-ink bg-ink px-4 pb-4 pt-4 text-cream">
          <p className="font-type text-[0.7rem] uppercase tracking-[0.18em] text-marigold">
            Private voice hearing · not recorded
          </p>
          <h1 id="hearing-heading" className="mt-1 text-3xl font-extrabold leading-none">
            The People <span className="text-marigold">vs.</span> {display}
          </h1>
          <div className="mt-3 flex items-end justify-between gap-3" aria-live="polite">
            <p className="ribbon !bg-marigold !text-ink text-xs">{phaseLabel[phase]}</p>
            {!over && (
              <p className="font-type text-4xl leading-none tabular-nums" aria-label={`${clockText(remaining)} left`}>
                {clockText(remaining)}
              </p>
            )}
          </div>
          {reactions.map((r) => (
            <span key={r.key} className="hearing-float" style={{ left: `${r.left}%` }} aria-hidden="true">
              {r.emoji}
            </span>
          ))}
        </header>

        {order > 0 && (
          <p className="hearing-order" role="status">
            🔨 Order, order!
          </p>
        )}

        <div className="p-4">
          {/* ---------------------------------------------------------------- verdict */}
          {(phase === "verdict" || phase === "closed") && state.startedAt !== null && (
            <div className={`text-center ${seat && !over ? "mb-5 border-b-[3px] border-dashed border-ink/30 pb-5" : ""}`}>
              {state.result && verdict ? (
                <>
                  <p className={`hearing-verdict ${verdict === "red" ? "text-flag-red" : verdict === "green" ? "text-flag-green" : ""}`}>
                    {verdict === "red" ? "Guilty" : verdict === "green" ? "Not guilty" : "Hung jury"}
                  </p>
                  <p className="mt-3 text-xl font-extrabold leading-tight">
                    {verdict === "red"
                      ? `${display} is a certified red flag.`
                      : verdict === "green"
                        ? `${display} is a certified green flag.`
                        : "The room could not agree. The case goes back to the group chat."}
                  </p>
                  <p className="mt-1 text-lg font-bold">
                    🚩 {state.result.red} · {state.result.green} 🟢
                  </p>
                  <div className="mt-4 text-left">
                    <ShareButtons
                      text={hearingVerdictText(display, verdict, state.result, pageUrl)}
                      url={pageUrl}
                      storyUrl={`/og/hearing/${id}?fmt=story`}
                      storyName={`${slug}-verdict`}
                    />
                  </div>
                </>
              ) : (
                <p className="py-6 text-xl font-extrabold">Counting the votes...</p>
              )}
              <Link href={namePath} className="btn mt-3 w-full text-base">
                See {display}&apos;s certificate
              </Link>
            </div>
          )}

          {phase === "expired" && (
            <div className="text-center">
              <p className="text-xl font-extrabold leading-tight">Nobody started this hearing in time.</p>
              <p className="mt-1 text-base">Open a fresh one from {display}&apos;s page.</p>
              <Link href={`/court/${slug}`} className="btn btn-pink mt-3 w-full text-lg">
                Back to the courtroom
              </Link>
            </div>
          )}

          {removed && !over && (
            <p role="alert" className="text-center text-lg font-bold text-flag-red">
              You were removed from this hearing.
            </p>
          )}

          {/* ---------------------------------------------------------------- join */}
          {!seat && !over && !removed && (phase === "lobby" || phase === "arguments" || mine) && (
            <div>
              <div className="flex items-start gap-3">
                <span className="shrink-0">
                  <Suzanne size={52} mood="judging" bg="#ffc21a" title="Judge Suzanne" />
                </span>
                <p className="bubble text-base">
                  {mine
                    ? "Wapas aa gayi? Seat wahi hai. Andar aa ja."
                    : "Side choose kar, bestie. Court mein neutral koi nahi hota."}
                </p>
              </div>

              {!mine && (
                <fieldset className="mt-4">
                  <legend className="text-xl font-extrabold">Pick your seat</legend>
                  <div className="mt-2 flex flex-col gap-2">
                    {ROLES.map((r) => {
                      const left = seatsLeft(r.role);
                      return (
                        <label
                          key={r.role}
                          className={`hearing-role ${role === r.role ? "hearing-role-on" : ""} ${left === 0 ? "opacity-45" : ""}`}
                        >
                          <input
                            type="radio"
                            name="role"
                            className="sr-only"
                            checked={role === r.role}
                            disabled={left === 0}
                            onChange={() => setRole(r.role)}
                          />
                          <span className="text-2xl" aria-hidden="true">
                            {r.emoji}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-lg font-extrabold leading-tight">{r.label}</span>
                            <span className="block text-sm leading-tight">{r.blurb}</span>
                          </span>
                          <span className="shrink-0 font-type text-xs uppercase">
                            {left === 0 ? "Full" : `${left} left`}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                  <label htmlFor="hearing-by" className="mt-3 block text-base font-bold">
                    Your first name <span className="font-normal opacity-70">(optional)</span>
                  </label>
                  <input
                    id="hearing-by"
                    className="field mt-1"
                    type="text"
                    autoComplete="given-name"
                    autoCapitalize="words"
                    maxLength={14}
                    value={by}
                    onChange={(e) => setBy(e.target.value)}
                    placeholder="Blank = Anonymous"
                  />
                </fieldset>
              )}

              <button
                type="button"
                className="btn btn-pink mt-4 w-full text-lg"
                disabled={busy || (!mine && !role)}
                onClick={() => void join(mine?.role ?? role)}
              >
                {busy ? "Entering the court..." : mine ? `Rejoin as ${mine.role}` : "Join the hearing"}
              </button>
              {!micSupported && (
                <p className="mt-2 text-sm font-bold text-flag-red">
                  This browser cannot use the mic. Open this link in Chrome or Safari to speak.
                </p>
              )}
              <p className="mt-2 text-sm leading-snug opacity-80">
                Only people with this link can join, up to {MAX_SEATS}. Your mic is used only while you are in the room
                and nothing is recorded. Keep it about the name and keep it kind: whoever opened the hearing can remove
                anyone.
              </p>
              {state.seats.length > 0 && (
                <p className="mt-3 text-sm font-bold">
                  Seated so far: {state.seats.map((s) => `${s.by} (${s.role})`).join(", ")}
                </p>
              )}
            </div>
          )}

          {!seat && !over && !removed && !mine && (phase === "voting" || (phase === "verdict" && !state.result)) && (
            <p className="text-center text-lg font-bold">The arguments are over. The verdict will appear here.</p>
          )}

          {/* ---------------------------------------------------------------- in the room */}
          {seat && !over && (
            <div>
              {needsTap && (
                <button
                  type="button"
                  className="btn btn-ink mb-3 w-full text-base"
                  onClick={() => void room.current?.startAudio().then(() => setNeedsTap(false))}
                >
                  Tap to hear the room
                </button>
              )}

              <ul className="flex flex-col gap-3">
                {ROLES.map((r) => {
                  const members = group(r.role);
                  return (
                    <li key={r.role}>
                      <p className="font-type text-[0.72rem] uppercase tracking-widest opacity-75">
                        {r.emoji} {r.label} · {members.length}
                      </p>
                      {members.length === 0 ? (
                        <p className="hearing-empty">Seat empty</p>
                      ) : (
                        <ul className="mt-1 flex flex-col gap-1.5">
                          {members.map((person) => (
                            <PersonChip
                              key={person.identity}
                              person={person}
                              onRemove={
                                isOpener && !person.local
                                  ? () => void act("remove", { identity: person.identity })
                                  : undefined
                              }
                            />
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>

              {phase === "lobby" && (
                <div className="mt-4 border-t-[3px] border-dashed border-ink/30 pt-4">
                  <p className="text-base font-bold">
                    {people.length < 2
                      ? "You are the only one here. Send the link to the group."
                      : "Everyone in? Start when ready. Arguments run for 8 minutes."}
                  </p>
                  <a
                    className="btn btn-whatsapp mt-2 w-full text-base"
                    href={whatsappLink(hearingInviteText(display, pageUrl))}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Summon the group on WhatsApp
                  </a>
                  <button type="button" className="btn mt-2 w-full text-base" onClick={() => void copy()}>
                    {copied ? "Link copied" : "Copy the hearing link"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-pink mt-2 w-full text-lg"
                    disabled={state.seats.length < 2}
                    onClick={() => void act("start")}
                  >
                    Start the hearing
                  </button>
                </div>
              )}

              {phase === "voting" && (
                <div className="mt-4 border-t-[3px] border-dashed border-ink/30 pt-4 text-center">
                  {canVote(seat.role) ? (
                    <>
                      <p className="text-xl font-extrabold leading-tight">
                        {myVote ? "Vote recorded. You can change it until time runs out." : `Your verdict on ${display}?`}
                      </p>
                      <div className="mt-2 grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          className={`btn btn-red px-2 text-lg ${myVote === "green" ? "opacity-50" : ""}`}
                          onClick={() => void vote("red")}
                        >
                          🚩 Guilty
                        </button>
                        <button
                          type="button"
                          className={`btn btn-green px-2 text-lg ${myVote === "red" ? "opacity-50" : ""}`}
                          onClick={() => void vote("green")}
                        >
                          🟢 Not guilty
                        </button>
                      </div>
                    </>
                  ) : (
                    <p className="text-xl font-extrabold leading-tight">The defendant does not vote. Sit tight.</p>
                  )}
                  <p className="mt-2 font-type text-sm uppercase tracking-wider">
                    {state.voted} of {voters} votes in
                  </p>
                </div>
              )}

              <div className="mt-4 border-t-[3px] border-dashed border-ink/30 pt-4">
                <div className="flex flex-wrap justify-center gap-2">
                  {REACTIONS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      data-sfx="none"
                      className="hearing-react"
                      onClick={() => react(emoji)}
                      aria-label={`React ${emoji}`}
                    >
                      {emoji}
                    </button>
                  ))}
                  <button
                    type="button"
                    data-sfx="none"
                    className="hearing-react px-3 text-base font-extrabold"
                    onClick={pressOrder}
                  >
                    🔨 Order!
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-3">
                  {canSpeak(seat.role) ? (
                    <button
                      type="button"
                      className={`btn px-2 text-base ${micOn ? "btn-teal" : ""}`}
                      onClick={() => void toggleMic()}
                      aria-pressed={micOn}
                    >
                      {micOn ? "🎙️ Mic on" : "🔇 Muted"}
                    </button>
                  ) : (
                    <p className="flex items-center justify-center rounded-2xl border-[3px] border-dashed border-ink/40 px-2 text-center text-sm font-bold leading-tight">
                      Jury listens and votes
                    </p>
                  )}
                  <button type="button" className="btn px-2 text-base" onClick={() => void room.current?.disconnect()}>
                    Leave
                  </button>
                </div>
                {micBlocked && (
                  <p className="mt-2 text-sm font-bold text-flag-red">
                    Your mic is off, so nobody can hear you. Tap the Muted button and choose Allow. If nothing pops up,
                    allow the microphone for this site in your browser settings, or open this link in Safari or Chrome.
                  </p>
                )}
                {!micBlocked && !micOn && canSpeak(seat.role) && (
                  <p className="mt-2 text-sm font-bold">You are muted. Tap the Muted button to speak.</p>
                )}
                {isOpener && phase === "arguments" && (
                  <button type="button" className="btn btn-ink mt-3 w-full text-base" onClick={() => void act("verdict")}>
                    Enough. Call for the verdict
                  </button>
                )}
              </div>
            </div>
          )}

          {error && (
            <p role="alert" className="mt-3 font-bold text-flag-red">
              {error}
            </p>
          )}
        </div>
      </section>

      <p className="text-center text-sm">
        Satire, just for fun. A hearing is about a name, not a real person.{" "}
        <Link href={namePath} className="font-bold underline">
          Back to {display}
        </Link>
      </p>
    </div>
  );
}
