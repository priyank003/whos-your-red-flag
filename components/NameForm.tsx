"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { JODI_LOADING_MESSAGES, LOADING_MESSAGES } from "@/lib/copy";
import { saveGuess } from "@/lib/guess";
import { sfx, sfxAny, sfxHold } from "@/lib/sfx";
import { SLANG, slangAny } from "@/lib/slang";
import { validateName } from "@/lib/validate";
import { BureauSeal, Suzanne } from "./Suzanne";

/** How long the loading screen waits for a guess before opening the file anyway. */
const LOADER_MS = 2600;
/** Once someone has guessed, the file opens this soon after. */
const AFTER_GUESS_MS = 650;

/**
 * Two identical animations under different names. Switching between them
 * replays the shake on every rejection without rebuilding the input, which
 * would close the keyboard on a phone.
 */
const shakeClass = (rejections: number) => (rejections === 0 ? "" : rejections % 2 ? "shake-a" : "shake-b");

type GuessOption = { value: string; label: string; emoji: string; className: string };

const NAME_GUESS: GuessOption[] = [
  { value: "red", label: "Red flag", emoji: "🚩", className: "btn-red" },
  { value: "green", label: "Green flag", emoji: "🟢", className: "btn-green" },
];
const JODI_GUESS: GuessOption[] = [
  { value: "chaos", label: "Chaos", emoji: "💥", className: "btn-red" },
  { value: "cute", label: "Cute", emoji: "💞", className: "btn-green" },
];

/**
 * Full-screen "the bureau is investigating" moment before a result. While it
 * runs, the person can guess the verdict; the result screen then tells them
 * whether they clocked it.
 */
function Loader({
  messages,
  question,
  options,
  chosen,
  onGuess,
}: {
  messages: string[];
  question: string;
  options: GuessOption[];
  chosen: string | null;
  onGuess: (value: string) => void;
}) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => {
      setIndex((i) => (i + 1) % messages.length);
    }, 560);
    // A heartbeat for as long as the file is being pulled. It stops the moment the result opens.
    const stopRoll = sfxHold("heart", 900);
    return () => {
      clearInterval(timer);
      stopRoll();
    };
  }, [messages.length]);

  return (
    <div
      className="sunburst fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 px-6 text-center"
      role="status"
      aria-live="polite"
    >
      <div className="relative">
        <div className="wiggle">
          <Suzanne size={132} mood="judging" />
        </div>
        <div className="spin-slow absolute -right-5 -top-3">
          <BureauSeal size={52} />
        </div>
      </div>
      <p className="text-2xl font-extrabold leading-tight">{messages[index]}</p>
      <div className="w-full max-w-xs">
        <p className="mb-2 text-lg font-extrabold leading-tight">{question}</p>
        <div className="grid grid-cols-2 gap-3">
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              data-sfx="pop"
              className={`btn ${option.className} whitespace-nowrap px-2 text-lg ${
                chosen === option.value ? "guess-picked" : chosen ? "opacity-40" : ""
              }`}
              onClick={() => onGuess(option.value)}
              disabled={Boolean(chosen)}
            >
              <span aria-hidden="true">{option.emoji}</span> {option.label}
            </button>
          ))}
        </div>
        <p className="mt-3 font-type text-xs uppercase tracking-widest">
          {chosen ? "Guess locked. Opening the file..." : "Guess if you dare. The file opens either way."}
        </p>
      </div>
    </div>
  );
}

function useLoaderNavigation() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const target = useRef<{ href: string; key: string } | null>(null);
  // The app keeps a page alive in the background after you leave it, so that
  // coming back is instant. Without this, coming back would show the loading
  // screen still up, covering everything. Leaving the page takes it down.
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
      target.current = null;
      setLoading(false);
      setChosen(null);
    },
    [],
  );

  /** Start the loading screen. `key` names the result, so the guess reaches the right page. */
  const go = (href: string, key: string) => {
    target.current = { href, key };
    setChosen(null);
    setLoading(true);
    saveGuess(key, null);
    sfx("whoosh");
    router.prefetch(href);
    timer.current = setTimeout(() => router.push(href), LOADER_MS);
  };

  /** Lock in a guess and open the file a moment later. */
  const guess = (choice: string) => {
    if (!target.current || chosen) return;
    const { href, key } = target.current;
    setChosen(choice);
    saveGuess(key, choice);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => router.push(href), AFTER_GUESS_MS);
  };
  return { loading, chosen, go, guess };
}

export function NameForm({ cta = "Check this name", id = "name" }: { cta?: string; id?: string }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [rejections, setRejections] = useState(0);
  const { loading, chosen, go, guess } = useLoaderNavigation();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = validateName(value);
    if (!result.ok) {
      setError(result.error);
      setRejections((n) => n + 1);
      sfxAny(["quack", "bonk", "honk", "boing"]);
      slangAny(SLANG.reject, { tone: "gold", top: 20 });
      return;
    }
    setError(null);
    go(`/n/${result.slug}`, result.slug);
  };

  return (
    <form onSubmit={submit} noValidate className="w-full">
      {loading && (
        <Loader
          messages={LOADING_MESSAGES}
          question="Quick guess: red flag or green flag?"
          options={NAME_GUESS}
          chosen={chosen}
          onGuess={guess}
        />
      )}
      <label htmlFor={id} className="mb-1 block text-left text-sm font-extrabold uppercase tracking-wider">
        First name
      </label>
      <div className={`flex flex-col gap-3 sm:flex-row ${shakeClass(rejections)}`}>
        <input
          id={id}
          className="field"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            sfx("key");
            if (error) setError(null);
          }}
          placeholder="e.g. Aryan"
          autoComplete="off"
          autoCapitalize="words"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          maxLength={24}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        <button type="submit" data-sfx="none" className="btn btn-pink shrink-0 text-xl" disabled={loading}>
          {cta}
        </button>
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="pop-in mt-3 flex items-start gap-2 text-left">
          <span className="shrink-0">
            <Suzanne size={40} mood="shook" />
          </span>
          <span className="bubble text-base">{error}</span>
        </p>
      )}
    </form>
  );
}

export function JodiForm() {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [rejections, setRejections] = useState(0);
  const { loading, chosen, go, guess } = useLoaderNavigation();

  const reject = (message: string) => {
    setError(message);
    setRejections((n) => n + 1);
    sfxAny(["quack", "bonk", "honk", "boing"]);
    slangAny(SLANG.reject, { tone: "gold", top: 20 });
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const first = validateName(a);
    if (!first.ok) return reject(`First name: ${first.error}`);
    const second = validateName(b);
    if (!second.ok) return reject(`Second name: ${second.error}`);
    setError(null);
    go(`/jodi/${first.slug}/${second.slug}`, `jodi:${first.slug}+${second.slug}`);
  };

  const input = (id: string, label: string, value: string, set: (v: string) => void, placeholder: string) => (
    <div className="flex-1">
      <label htmlFor={id} className="mb-1 block text-left text-sm font-extrabold uppercase tracking-wider">
        {label}
      </label>
      <input
        id={id}
        className="field"
        value={value}
        onChange={(e) => {
          set(e.target.value);
          sfx("key");
          if (error) setError(null);
        }}
        placeholder={placeholder}
        autoComplete="off"
        autoCapitalize="words"
        autoCorrect="off"
        spellCheck={false}
        maxLength={24}
      />
    </div>
  );

  return (
    <form onSubmit={submit} noValidate className="w-full">
      {loading && (
        <Loader
          messages={JODI_LOADING_MESSAGES}
          question="Quick guess: cute or chaos?"
          options={JODI_GUESS}
          chosen={chosen}
          onGuess={guess}
        />
      )}
      <div className={`flex flex-col items-stretch gap-2 sm:flex-row sm:items-end ${shakeClass(rejections)}`}>
        {input("jodi-a", "First name", a, setA, "e.g. Rahul")}
        <span className="text-center text-3xl font-extrabold leading-none sm:pb-3" aria-hidden="true">
          +
        </span>
        {input("jodi-b", "Second name", b, setB, "e.g. Priya")}
      </div>
      <button type="submit" data-sfx="none" className="btn btn-ink mt-4 w-full text-xl" disabled={loading}>
        Get the Jodi Report
      </button>
      {error && (
        <p role="alert" className="pop-in mt-3 flex items-start gap-2 text-left">
          <span className="shrink-0">
            <Suzanne size={40} mood="shook" />
          </span>
          <span className="bubble text-base">{error}</span>
        </p>
      )}
    </form>
  );
}
