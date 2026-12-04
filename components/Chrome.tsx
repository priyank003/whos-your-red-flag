import Link from "next/link";
import { TICKER } from "@/lib/copy";
import { SoundToggle } from "./SoundBoard";
import { BureauSeal } from "./Suzanne";

export function Header() {
  return (
    <header className="flex items-center justify-between gap-2 border-b-[3px] border-ink bg-cream px-3 py-2">
      <Link href="/" className="flex min-w-0 items-center gap-2" aria-label="Who's Your Red Flag? Home">
        <BureauSeal size={38} color="#d2212e" />
        <span className="whitespace-nowrap text-base font-extrabold uppercase leading-[0.95] tracking-wide sm:text-lg">
          Who&apos;s Your
          <br />
          <span className="text-flag-red">Red Flag?</span>
        </span>
      </Link>
      <nav className="flex shrink-0 items-center gap-0.5 text-base font-extrabold sm:gap-1" aria-label="Main">
        <SoundToggle />
        <Link href="/jodi" data-sfx="tap" className="rounded-full px-2 py-2 hover:bg-marigold">
          Jodi
        </Link>
        <Link href="/leaderboard" data-sfx="tap" className="rounded-full bg-ink px-3 py-2 text-marigold">
          Leaderboard
        </Link>
      </nav>
    </header>
  );
}

/** Scrolling strip of fake bureau announcements. Decorative, so hidden from screen readers. */
export function Ticker() {
  const items = TICKER.map((text) => (
    <span key={text} className="mx-5 inline-flex items-center gap-3 py-1.5 text-sm font-bold tracking-wide">
      <span className="rounded bg-pink px-1.5 pt-0.5 text-xs font-extrabold text-white">BUREAU</span>
      {text}
    </span>
  ));
  return (
    <div className="ticker" aria-hidden="true">
      <div className="ticker-track">
        <div className="inline-flex">{items}</div>
        <div className="inline-flex">{items}</div>
      </div>
    </div>
  );
}

export function Footer() {
  return (
    <footer className="mt-12 bg-ink px-5 pb-10 pt-8 text-cream">
      <div className="mx-auto flex max-w-2xl flex-col gap-4 text-center">
        <p className="text-lg font-extrabold text-marigold">
          This is satire and just for fun.
        </p>
        <p className="text-base leading-snug opacity-90">
          Who&apos;s Your Red Flag? is a parody site. The Akhil Bharatiya Red Flag Bureau is not a real bureau and has nothing to do with any government
          body. Percentages come from a formula plus public votes. They describe a name, not any real person
          with that name.
        </p>
        <nav className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-base font-bold" aria-label="Footer">
          <Link href="/" className="underline">
            Check a name
          </Link>
          <Link href="/jodi" className="underline">
            Jodi Report
          </Link>
          <Link href="/leaderboard" className="underline">
            Leaderboard
          </Link>
          <Link href="/report" className="underline">
            Report a roast
          </Link>
        </nav>
        <p className="font-type text-xs uppercase tracking-widest opacity-70">
          Form RF-420 · Verified by the group chat
        </p>
      </div>
    </footer>
  );
}
