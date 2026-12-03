"use client";

import Link from "next/link";
import { useState, useSyncExternalStore, type FormEvent } from "react";

const REASONS = [
  { value: "offensive", label: "It is offensive or hurtful" },
  { value: "identity", label: "It targets a religion, caste, region, body or similar" },
  { value: "real-person", label: "It is being used to harass a real person" },
  { value: "other", label: "Something else" },
];

const noSubscribe = () => () => {};

export function ReportForm() {
  // Prefill from "?name=" without making the page wait on the URL.
  const fromUrl = useSyncExternalStore(
    noSubscribe,
    () => new URLSearchParams(window.location.search).get("name") ?? "",
    () => "",
  );
  const [name, setName] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);
  const nameValue = name ?? fromUrl;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!nameValue.trim() || !reason) {
      setError("Please enter the name and pick a reason.");
      return;
    }
    setState("sending");
    setError(null);
    try {
      const response = await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: nameValue, reason, details }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error ?? "Could not send the report. Please try again.");
        setState("idle");
        return;
      }
      setState("sent");
    } catch {
      setError("No network. Please try again.");
      setState("idle");
    }
  };

  if (state === "sent") {
    return (
      <div className="text-center" role="status">
        <p className="text-3xl font-extrabold">Report received.</p>
        <p className="mt-2 text-lg">Thank you. A human reads these and removes roasts that cross the line.</p>
        <Link href="/" className="btn btn-pink mt-4 text-lg">
          Back to the bureau
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <div>
        <label htmlFor="report-name" className="mb-1 block text-sm font-extrabold uppercase tracking-wider">
          Which name or jodi?
        </label>
        <input
          id="report-name"
          className="field"
          value={nameValue}
          onChange={(e) => setName(e.target.value)}
          maxLength={40}
          autoComplete="off"
        />
      </div>
      <fieldset>
        <legend className="mb-1 text-sm font-extrabold uppercase tracking-wider">What is wrong with it?</legend>
        <div className="flex flex-col gap-2">
          {REASONS.map((r) => (
            <label
              key={r.value}
              className="flex cursor-pointer items-center gap-3 rounded-2xl border-[3px] border-ink bg-white px-3 py-2 text-lg font-bold has-[:checked]:bg-marigold"
            >
              <input
                type="radio"
                name="reason"
                value={r.value}
                checked={reason === r.value}
                onChange={() => setReason(r.value)}
                className="h-5 w-5 accent-[#1b1235]"
              />
              {r.label}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor="report-details" className="mb-1 block text-sm font-extrabold uppercase tracking-wider">
          Anything to add? (optional)
        </label>
        <textarea
          id="report-details"
          className="field min-h-28 text-lg"
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          maxLength={500}
          rows={3}
        />
      </div>
      {error && (
        <p role="alert" className="font-bold text-flag-red">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn-ink text-xl" disabled={state === "sending"}>
        {state === "sending" ? "Sending..." : "Send report"}
      </button>
    </form>
  );
}
