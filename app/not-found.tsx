import type { Metadata } from "next";
import Link from "next/link";
import { Suzanne } from "@/components/Suzanne";

export const metadata: Metadata = { title: "File not found" };

export default function NotFound() {
  return (
    <section className="sunburst px-4 py-12 text-center">
      <div className="mx-auto flex max-w-md flex-col items-center gap-5">
        <p className="ribbon text-sm">Error 404</p>
        <h1 className="poster-title text-[clamp(3.2rem,17vw,5.5rem)] uppercase">
          File
          <br />
          Ghosted
        </h1>
        <div className="card w-full p-4 text-left">
          <div className="flex items-start gap-3">
            <span className="shrink-0">
              <Suzanne size={72} mood="shook" />
            </span>
            <p className="bubble text-lg">
              Yeh page ne bhi ghost kar diya. Seen at 2:14am, phir kuch nahi.
            </p>
          </div>
          <ul className="mt-4 font-type text-sm leading-relaxed">
            <li>Checked the group chat: nothing.</li>
            <li>Checked the archived chats: nothing.</li>
            <li>Checked the close friends list: you were not on it. Sorry.</li>
          </ul>
        </div>
        <Link href="/" className="btn btn-pink w-full text-xl">
          Go check a name instead
        </Link>
      </div>
    </section>
  );
}
