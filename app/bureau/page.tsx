import type { Metadata } from "next";
import { StatsDesk } from "@/components/StatsDesk";

export const metadata: Metadata = {
  title: "Back office",
  robots: { index: false, follow: false },
};

export default function BureauPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 pt-8">
      <h1 className="poster-title text-[clamp(2.4rem,12vw,3.6rem)] uppercase">Back office</h1>
      <p className="mt-2 text-lg font-bold">Staff only. Suzanne is watching.</p>
      <StatsDesk />
    </div>
  );
}
