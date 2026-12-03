import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { JodiExperience } from "@/components/JodiExperience";
import { Suzanne } from "@/components/Suzanne";
import { JodiForm } from "@/components/NameForm";
import { getJodiResult } from "@/lib/jodi";
import { displayName } from "@/lib/names";
import { siteHost, siteUrl } from "@/lib/site";
import { parseSlug } from "@/lib/validate";

type Props = PageProps<"/jodi/[a]/[b]">;

/** One sample pair is built ahead of time; every other pair is built on first visit and cached. */
export function generateStaticParams() {
  return [{ a: "rahul", b: "priya" }];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { a, b } = await params;
  const slugA = parseSlug(a);
  const slugB = parseSlug(b);
  if (!slugA || !slugB) return { title: "Jodi application rejected", robots: { index: false } };
  const names = `${displayName(slugA)} + ${displayName(slugB)}`;
  const path = `/jodi/${slugA}/${slugB}`;
  const title = `${names}: Jodi Report`;
  const description = `How big a compatibility disaster is ${names}? See the official-looking report, then check your own jodi.`;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: path,
      images: [{ url: `/og${path}`, width: 1200, height: 630, alt: `${names}: Jodi Report` }],
    },
    twitter: { card: "summary_large_image", title, description, images: [`/og${path}`] },
  };
}

async function Result({ params }: Pick<Props, "params">) {
  const { a, b } = await params;
  const slugA = parseSlug(a);
  const slugB = parseSlug(b);
  if (!slugA || !slugB) {
    return (
      <div className="mx-auto flex max-w-md flex-col gap-5">
        <section className="card p-5 text-center">
          <p className="ribbon text-xs">Form JD-143 returned</p>
          <h1 className="mt-3 text-4xl font-extrabold leading-none">Jodi application rejected</h1>
          <div className="mt-4 flex items-start gap-3 text-left">
            <span className="shrink-0">
              <Suzanne size={64} mood="shook" />
            </span>
            <p className="bubble text-lg">Do asli first names chahiye. Yeh form adhoora hai.</p>
          </div>
        </section>
        <section className="card p-4">
          <JodiForm />
        </section>
      </div>
    );
  }
  return (
    <JodiExperience
      key={`${slugA}+${slugB}`}
      result={getJodiResult(slugA, slugB)}
      siteUrl={siteUrl()}
      host={siteHost()}
    />
  );
}

export default function JodiResultPage({ params }: Props) {
  return (
    <div className="sunburst px-4 pb-4 pt-6">
      <Suspense
        fallback={
          <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center" role="status">
            <div className="wiggle">
              <Suzanne size={110} />
            </div>
            <p className="text-2xl font-extrabold">Pulling both files...</p>
          </div>
        }
      >
        <Result params={params} />
      </Suspense>
      <p className="mt-8 text-center">
        <Link href="/" className="font-extrabold underline decoration-pink decoration-4 underline-offset-2">
          Check a single name instead
        </Link>
      </p>
    </div>
  );
}
