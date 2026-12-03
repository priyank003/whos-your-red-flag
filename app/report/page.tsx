import type { Metadata } from "next";
import { ReportForm } from "@/components/ReportForm";

export const metadata: Metadata = {
  title: "Report a roast",
  description: "Tell us about a roast that crossed the line and we will remove it.",
  alternates: { canonical: "/report" },
};

export default function ReportPage() {
  return (
    <div className="mx-auto max-w-md px-4 pt-8">
      <h1 className="text-5xl font-extrabold leading-none">Report a roast</h1>
      <p className="mb-5 mt-3 text-lg leading-snug">
        The jokes here are meant to be about texting and dating habits and nothing else. If one hurt, or targets
        who someone is, tell us and it will be removed.
      </p>
      <div className="card p-4">
        <ReportForm />
      </div>
    </div>
  );
}
