"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { JODI_LOADING_MESSAGES, LOADING_MESSAGES } from "@/lib/copy";
import { validateName } from "@/lib/validate";
import { BureauSeal, Suzanne } from "./Suzanne";

const LOADER_MS = 1700;

/** Full-screen "the bureau is investigating" moment before a result. */
function Loader({ messages }: { messages: string[] }) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setIndex((i) => (i + 1) % messages.length), 560);
    return () => clearInterval(timer);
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
      <p className="font-type text-sm uppercase tracking-widest">Investigation in progress</p>
    </div>
  );
}

function useLoaderNavigation() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const go = (href: string) => {
    setLoading(true);
    router.prefetch(href);
    timer.current = setTimeout(() => router.push(href), LOADER_MS);
  };
  return { loading, go };
}

export function NameForm({ cta = "Check this name", id = "name" }: { cta?: string; id?: string }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { loading, go } = useLoaderNavigation();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = validateName(value);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    go(`/n/${result.slug}`);
  };

  return (
    <form onSubmit={submit} noValidate className="w-full">
      {loading && <Loader messages={LOADING_MESSAGES} />}
      <label htmlFor={id} className="mb-1 block text-left text-sm font-extrabold uppercase tracking-wider">
        First name
      </label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          id={id}
          className="field"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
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
        <button type="submit" className="btn btn-pink shrink-0 text-xl" disabled={loading}>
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
  const { loading, go } = useLoaderNavigation();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const first = validateName(a);
    if (!first.ok) return setError(`First name: ${first.error}`);
    const second = validateName(b);
    if (!second.ok) return setError(`Second name: ${second.error}`);
    setError(null);
    go(`/jodi/${first.slug}/${second.slug}`);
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
      {loading && <Loader messages={JODI_LOADING_MESSAGES} />}
      <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-end">
        {input("jodi-a", "First name", a, setA, "e.g. Rahul")}
        <span className="text-center text-3xl font-extrabold leading-none sm:pb-3" aria-hidden="true">
          +
        </span>
        {input("jodi-b", "Second name", b, setB, "e.g. Priya")}
      </div>
      <button type="submit" className="btn btn-ink mt-4 w-full text-xl" disabled={loading}>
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
