import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { HearingRoom } from "@/components/HearingRoom";
import { Suzanne } from "@/components/Suzanne";
import { HEARING_ID, verdictOf } from "@/lib/hearing";
import { getHearing } from "@/lib/hearingStore";
import { preview } from "@/lib/meta";
import { displayName } from "@/lib/names";
import { siteUrl } from "@/lib/site";
import { parseSlug } from "@/lib/validate";

type Props = PageProps<"/hearing/[name]/[id]">;

/** The name is in the address so the link preview can say whose hearing it is without a database read. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { name, id } = await params;
  const slug = parseSlug(name);
  if (!slug) return { title: "No such hearing", robots: { index: false } };
  const display = displayName(slug);

  // Once there is a verdict, the link is being passed around as a result, so the preview shows it.
  // A hearing's state depends on the clock, so this is worked out per request, never ahead of time.
  await connection();
  const state = HEARING_ID.test(id) ? await getHearing(id).catch(() => null) : null;
  if (state?.result && state.slug === slug) {
    const verdict = verdictOf(state.result);
    const outcome = verdict === "red" ? "GUILTY" : verdict === "green" ? "NOT GUILTY" : "HUNG JURY";
    const title = `Verdict: ${outcome}. The People vs. ${display}`;
    const description =
      verdict === "hung"
        ? `The room could not agree on ${display}. Put your own name on trial.`
        : `${display} is a certified ${verdict} flag, by vote of a voice hearing. Put your own name on trial.`;
    return {
      title,
      description,
      robots: { index: false, follow: false },
      // "?v=verdict" gives the verdict image its own address, so apps that cached the summons fetch it fresh.
      ...preview({ title, description, path: `/hearing/${slug}/${id}`, image: `/og/hearing/${id}?v=verdict`, alt: title }),
    };
  }

  const title = `You are summoned: The People vs. ${display}`;
  const description = `${display} is on trial in a private voice hearing. Pick a side, join with your mic, and vote on the verdict.`;
  return {
    title,
    description,
    // Private rooms: never in search results.
    robots: { index: false, follow: false },
    ...preview({
      title,
      description,
      path: `/hearing/${slug}/${id}`,
      image: state ? `/og/hearing/${id}` : `/og/n/${slug}?kind=court`,
      alt: title,
    }),
  };
}

function Missing({ slug }: { slug: string | null }) {
  return (
    <div className="mx-auto flex max-w-md flex-col gap-5">
      <section className="card p-5 text-center">
        <p className="ribbon text-xs">Case file not found</p>
        <h1 className="mt-3 text-4xl font-extrabold leading-none">No such hearing</h1>
        <div className="mt-4 flex items-start gap-3 text-left">
          <span className="shrink-0">
            <Suzanne size={64} mood="shook" />
          </span>
          <p className="bubble text-lg">Yeh hearing ya toh khatam ho gayi, ya kabhi thi hi nahi.</p>
        </div>
        <Link href={slug ? `/court/${slug}` : "/"} className="btn btn-pink mt-4 w-full text-lg">
          {slug ? "Open a new hearing" : "Check a name"}
        </Link>
      </section>
    </div>
  );
}

async function Hearing({ params }: Pick<Props, "params">) {
  // Every hearing is live and private, so this is rendered per request.
  await connection();
  const { name, id } = await params;
  const slug = parseSlug(name);
  const state = slug && HEARING_ID.test(id) ? await getHearing(id).catch(() => null) : null;
  if (!state || state.slug !== slug) return <Missing slug={slug} />;
  return <HearingRoom key={id} initial={state} siteUrl={siteUrl()} />;
}

export default function HearingPage({ params }: Props) {
  return (
    <div className="sunburst px-4 pb-4 pt-6">
      <Suspense
        fallback={
          <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center" role="status">
            <Suzanne size={96} mood="judging" />
            <p className="text-2xl font-extrabold">Opening the courtroom doors...</p>
          </div>
        }
      >
        <Hearing params={params} />
      </Suspense>
    </div>
  );
}
