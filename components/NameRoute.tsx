import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { NameExperience } from "@/components/NameExperience";
import { NameForm } from "@/components/NameForm";
import { Suzanne } from "@/components/Suzanne";
import { voiceEnabled } from "@/lib/livekit";
import { preview } from "@/lib/meta";
import { displayName, getNameResult } from "@/lib/names";
import { siteHost, siteUrl } from "@/lib/site";
import { parseSlug, validateName } from "@/lib/validate";

/**
 * A name has three addresses that show the same page but open on a different
 * part of it, each with its own link preview:
 *
 *   /n/shreya      the certificate
 *   /save/shreya   "vote to save her", open on the vote
 *   /court/shreya  the courtroom
 */
export type NameMode = "name" | "save" | "court";

const OBJECT = { m: "him", f: "her", n: "them" } as const;

export function nameMetadata(raw: string, mode: NameMode): Metadata {
  const slug = parseSlug(raw);
  if (!slug) return { title: "Application rejected", robots: { index: false } };
  const display = displayName(slug);
  const them = OBJECT[getNameResult(slug).pronoun];

  const copy =
    mode === "save"
      ? {
          tab: `Vote to save ${display}`,
          title: `SOS: ${display} needs your vote`,
          description: `${display} is on the red flag list. One tap to save ${them}, or make it worse. Then check your own name.`,
          image: `/og/n/${slug}?kind=save`,
        }
      : mode === "court"
        ? {
            tab: `The People vs. ${display}`,
            title: `The People vs. ${display}: you are called as a witness`,
            description: `Say why ${display} is a red flag or a green flag. Anonymous allowed. Then check your own name.`,
            image: `/og/n/${slug}?kind=court`,
          }
        : {
            tab: `Is ${display} a red flag?`,
            title: `${display}'s certificate is out. Red flag or green flag?`,
            description: `The Red Flag Bureau has examined every ${display}. See the verdict, vote, then check your own name.`,
            image: `/og/n/${slug}`,
          };

  const path = mode === "name" ? `/n/${slug}` : `/${mode}/${slug}`;
  return {
    title: copy.tab,
    description: copy.description,
    // All three addresses are one page as far as search engines are concerned.
    alternates: { canonical: `/n/${slug}` },
    ...(mode === "name" ? {} : { robots: { index: false, follow: true } }),
    ...preview({ title: copy.title, description: copy.description, path, image: copy.image, alt: copy.title }),
  };
}

function Rejected({ raw }: { raw: string }) {
  let attempt = raw;
  try {
    attempt = decodeURIComponent(raw);
  } catch {
    // Keep the raw value.
  }
  const check = validateName(attempt);
  return (
    <div className="mx-auto flex max-w-md flex-col gap-5">
      <section className="card p-5 text-center">
        <p className="ribbon text-xs">Form RF-420 returned</p>
        <h1 className="mt-3 text-4xl font-extrabold leading-none">Application rejected</h1>
        <div className="mt-4 flex items-start gap-3 text-left">
          <span className="shrink-0">
            <Suzanne size={64} mood="shook" />
          </span>
          <p className="bubble text-lg">{check.ok ? "Yeh naam form mein fit nahi hota." : check.error}</p>
        </div>
        <p className="mt-4 text-base">The bureau only accepts one first name, in English letters, 2 to 14 long.</p>
      </section>
      <section className="card p-4">
        <NameForm />
      </section>
    </div>
  );
}

async function Result({ params, mode }: { params: Promise<{ name: string }>; mode: NameMode }) {
  const { name } = await params;
  const slug = parseSlug(name);
  if (!slug) return <Rejected raw={name} />;
  return (
    <NameExperience
      key={slug}
      result={getNameResult(slug)}
      siteUrl={siteUrl()}
      host={siteHost()}
      voice={voiceEnabled()}
      mode={mode}
    />
  );
}

function Skeleton() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center" role="status">
      <div className="wiggle">
        <Suzanne size={110} />
      </div>
      <p className="text-2xl font-extrabold">Pulling the file...</p>
    </div>
  );
}

export function NameRoute({ params, mode }: { params: Promise<{ name: string }>; mode: NameMode }) {
  return (
    <div className="sunburst px-4 pb-4 pt-6">
      <Suspense fallback={<Skeleton />}>
        <Result params={params} mode={mode} />
      </Suspense>
      <p className="mt-8 text-center">
        <Link href="/leaderboard" className="font-extrabold underline decoration-pink decoration-4 underline-offset-2">
          See who tops the red flag leaderboard
        </Link>
      </p>
    </div>
  );
}
