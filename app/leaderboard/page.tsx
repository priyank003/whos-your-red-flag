import { preview } from "@/lib/meta";
import type { Metadata } from "next";
import { Leaderboard } from "@/components/Leaderboard";
import { RankSearch } from "@/components/RankSearch";

const description = "Top 10 red flags, top 10 green flags, and the name everyone is fighting over today. Is yours on the list?";

export const metadata: Metadata = {
  title: "Leaderboard: top red flag and green flag names",
  description,
  alternates: { canonical: "/leaderboard" },
  ...preview({
    title: "India's most wanted red flag names, live",
    description,
    path: "/leaderboard",
    image: "/og/leaderboard",
    alt: "The number one red flag name right now",
  }),
};

export default function LeaderboardPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 pt-8">
      <div className="mb-6 text-center">
        <p className="ribbon text-sm">Updated every 30 seconds</p>
        <h1 className="poster-title mt-3 text-[clamp(2.8rem,14vw,4.5rem)] uppercase">Leaderboard</h1>
        <p className="mx-auto mt-3 max-w-sm text-lg font-bold leading-snug">
          Rankings move with public votes. Tap a name to vote on it.
        </p>
      </div>
      <div className="mb-5">
        <RankSearch />
      </div>
      <Leaderboard />
      <p className="mt-6 text-center text-sm">
        Names outside the bureau&apos;s 300 files join the board after 10 votes.
      </p>
    </div>
  );
}
