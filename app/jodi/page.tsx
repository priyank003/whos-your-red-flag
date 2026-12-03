import { preview } from "@/lib/meta";
import type { Metadata } from "next";
import { SuzanneTalks } from "@/components/SuzanneTalks";
import { JodiForm } from "@/components/NameForm";

const description = "Two first names in, one stamped compatibility disaster rating out. Test your jodi before the group chat does.";

export const metadata: Metadata = {
  title: "Jodi Report: compatibility disaster rating",
  description,
  alternates: { canonical: "/jodi" },
  ...preview({
    title: "Jodi or disaster? Get the official report",
    description,
    path: "/jodi",
    image: "/og/jodi/rahul/priya",
    alt: "A sample Jodi Report",
  }),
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
