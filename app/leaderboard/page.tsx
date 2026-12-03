import type { Metadata } from "next";
import { Leaderboard } from "@/components/Leaderboard";

export const metadata: Metadata = {
  title: "Leaderboard: top red flag and green flag names",
  description: "Live top 10 red flag names, top 10 green flag names, and the most fought-over name today.",
  alternates: { canonical: "/leaderboard" },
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
      <Leaderboard />
      <p className="mt-6 text-center text-sm">
        Names outside the bureau&apos;s 300 files join the board after 10 votes.
      </p>
    </div>
  );
}
