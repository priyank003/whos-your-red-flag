import Link from "next/link";
import { Leaderboard } from "@/components/Leaderboard";
import { SuzanneTalks } from "@/components/SuzanneTalks";
import { NameForm } from "@/components/NameForm";
import { EXAMPLE_NAMES } from "@/lib/copy";

const STEPS = [
  { n: "1", title: "Enter a first name", text: "Yours, your crush's, your ex's. First names only." },
  { n: "2", title: "Get the certificate", text: "A stamped verdict with the evidence, signed by Suzanne." },
  { n: "3", title: "Let the public vote", text: "Every 🚩 and 🟢 moves the percentage. Send it to the group chat." },
];

export default function Home() {
  return (
    <>
      <section className="sunburst px-4 pb-10 pt-8 text-center">
        <div className="mx-auto flex max-w-md flex-col items-center gap-5">
          <h1 className="flex flex-col items-center gap-3">
            <span className="ribbon text-base">Who&apos;s your</span>
            <span className="poster-title text-[clamp(4.6rem,24vw,7.2rem)] uppercase">
              Red
              <br />
              Flag?
            </span>
          </h1>
          <p className="max-w-xs text-xl font-bold leading-snug">
            Type a first name. Get an official-looking certificate of how big a red flag it is.
          </p>
          <p className="-mt-2 font-type text-xs uppercase tracking-widest opacity-80">
            Certificates issued by the Akhil Bharatiya Red Flag Bureau
          </p>

          <div className="card w-full p-4">
            <div className="mb-4">
              <SuzanneTalks line="Naam bol. Tea main spill karungi." />
            </div>
            <NameForm />
            <p className="mt-4 text-left text-sm font-bold uppercase tracking-wider opacity-70">Or try one</p>
            <ul className="mt-1 flex flex-wrap gap-2">
              {EXAMPLE_NAMES.map((name) => (
                <li key={name}>
                  <Link
                    href={`/n/${name.toLowerCase()}`}
                    data-sfx="pop"
                    className="inline-block rounded-full border-[3px] border-ink bg-white px-3 pt-0.5 text-base font-extrabold"
                  >
                    {name}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  href="/n/sharmajikabeta"
                  className="inline-block rounded-full border-[3px] border-ink bg-marigold px-3 pt-0.5 text-base font-extrabold"
                >
                  Sharma ji ka beta
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </section>
      <div className="zigzag" aria-hidden="true" />

      <div className="mx-auto flex max-w-2xl flex-col gap-10 px-4 pt-10">
        <section className="card rotate-[0.6deg] bg-pink p-5 text-white" aria-labelledby="jodi-heading">
          <p className="ribbon text-xs">Form JD-143</p>
          <h2 id="jodi-heading" className="mt-2 text-4xl font-extrabold leading-none">
            Jodi Report
          </h2>
          <p className="mb-4 mt-2 text-lg leading-snug">
            Two names in, one compatibility disaster rating out. Test it before the hard launch.
          </p>
          <Link href="/jodi" className="btn w-full text-xl">
            Check a jodi
          </Link>
        </section>

        <section aria-labelledby="board-heading">
          <h2 id="board-heading" className="mb-4 text-center text-4xl font-extrabold leading-none">
            Live leaderboard
          </h2>
          <Leaderboard compact />
        </section>

        <section aria-labelledby="how-heading">
          <h2 id="how-heading" className="mb-4 text-center text-4xl font-extrabold leading-none">
            How the bureau works
          </h2>
          <ol className="grid gap-4 sm:grid-cols-3">
            {STEPS.map((step) => (
              <li key={step.n} className="card p-4">
                <span className="mb-2 flex h-11 w-11 items-center justify-center rounded-full border-[3px] border-ink bg-marigold text-2xl font-extrabold">
                  {step.n}
                </span>
                <h3 className="text-xl font-extrabold leading-tight">{step.title}</h3>
                <p className="mt-1 text-base leading-snug">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
}
