import type { Metadata } from "next";
import { SuzanneTalks } from "@/components/SuzanneTalks";
import { JodiForm } from "@/components/NameForm";

export const metadata: Metadata = {
  title: "Jodi Report: compatibility disaster rating",
  description: "Enter two first names and get an official-looking compatibility disaster rating. Satire, just for fun.",
  alternates: { canonical: "/jodi" },
};

export default function JodiPage() {
  return (
    <section className="sunburst px-4 pb-10 pt-8 text-center">
      <div className="mx-auto flex max-w-md flex-col items-center gap-5">
        <p className="ribbon text-sm">Form JD-143</p>
        <h1 className="poster-title text-[clamp(3.6rem,19vw,6rem)] uppercase">
          Jodi
          <br />
          Report
        </h1>
        <p className="max-w-xs text-xl font-bold leading-snug">
          Two first names in. One compatibility disaster rating out.
        </p>
        <div className="card w-full p-4">
          <div className="mb-4">
            <SuzanneTalks line="Dono ke naam bata. Main dekhti hoon kitna bada disaster hai." />
          </div>
          <JodiForm />
        </div>
      </div>
    </section>
  );
}
