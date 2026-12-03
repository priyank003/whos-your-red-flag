import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Suzanne } from "@/components/Suzanne";
import { NameExperience } from "@/components/NameExperience";
import { NameForm } from "@/components/NameForm";
import { voiceEnabled } from "@/lib/livekit";
import { CURATED_SLUGS, displayName, getNameResult } from "@/lib/names";
import { siteHost, siteUrl } from "@/lib/site";
import { parseSlug, validateName } from "@/lib/validate";

type Props = PageProps<"/n/[name]">;

/** The 300 hand-written names are built ahead of time. Any other name is built on first visit and cached. */
export function generateStaticParams() {
  return CURATED_SLUGS.map((name) => ({ name }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { name } = await params;
  const slug = parseSlug(name);
  if (!slug) {
    return { title: "Application rejected", robots: { index: false } };
  }
  const display = displayName(slug);
  const title = `Is ${display} a red flag?`;
  const description = `See the official-looking certificate for the name ${display}, vote 🚩 or 🟢, then check your own name.`;
  return {
    title,
    description,
    alternates: { canonical: `/n/${slug}` },
    openGraph: {
      title: `${title} See the certificate.`,
      description,
      url: `/n/${slug}`,
      images: [{ url: `/og/n/${slug}`, width: 1200, height: 630, alt: `${display}: red flag certificate` }],
    },
    twitter: { card: "summary_large_image", title, description, images: [`/og/n/${slug}`] },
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

async function Result({ params }: Pick<Props, "params">) {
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

export default function NamePage({ params }: Props) {
  return (
    <div className="sunburst px-4 pb-4 pt-6">
      <Suspense fallback={<Skeleton />}>
        <Result params={params} />
      </Suspense>
      <p className="mt-8 text-center">
        <Link href="/leaderboard" className="font-extrabold underline decoration-pink decoration-4 underline-offset-2">
          See who tops the red flag leaderboard
        </Link>
      </p>
    </div>
  );
}
