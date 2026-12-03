"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { JodiResult } from "@/lib/jodi";
import { jodiShareText } from "@/lib/share";
import { JodiCertificate } from "./Certificate";
import { JodiForm } from "./NameForm";
import { Confetti, ShareButtons } from "./Share";

const BAD = ["💥", "🚩", "🚨", "💥"];
const GOOD = ["💚", "✨", "🎉", "💞"];

export function JodiExperience({ result, siteUrl, host }: { result: JodiResult; siteUrl: string; host: string }) {
  const [burst, setBurst] = useState(0);
  useEffect(() => {
    const timer = setTimeout(() => setBurst(1), 1500);
    return () => clearTimeout(timer);
  }, []);

  const path = `/jodi/${result.a.slug}/${result.b.slug}`;
  const url = `${siteUrl}${path}`;
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-6">
      <Confetti burst={burst} pieces={result.tier >= 3 ? BAD : GOOD} />
      <JodiCertificate result={result} host={host} />

      <section className="card p-4" aria-labelledby="share-heading">
        <h2 id="share-heading" className="mb-3 text-2xl font-extrabold leading-tight">
          Send this to both of them
        </h2>
        <ShareButtons
          text={jodiShareText(result.a.display, result.b.display, result.disaster, url)}
          url={url}
          storyUrl={`/og${path}?fmt=story`}
          storyName={`${result.a.slug}-${result.b.slug}-jodi-report`}
        />
      </section>

      <section className="card p-4">
        <h2 className="mb-2 text-2xl font-extrabold leading-tight">Each name has its own file</h2>
        <div className="grid grid-cols-2 gap-3">
          <Link href={`/n/${result.a.slug}`} className="btn text-base">
            {result.a.display}&apos;s certificate
          </Link>
          <Link href={`/n/${result.b.slug}`} className="btn text-base">
            {result.b.display}&apos;s certificate
          </Link>
        </div>
      </section>

      <section className="card p-4">
        <h2 className="mb-3 text-2xl font-extrabold leading-tight">Try another jodi</h2>
        <JodiForm />
      </section>

      <p className="text-center text-sm">
        Think this crossed a line?{" "}
        <Link href={`/report?name=${result.a.slug}+${result.b.slug}`} className="font-bold underline">
          Report it
        </Link>
      </p>
    </div>
  );
}
