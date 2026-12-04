"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Suzanne } from "@/components/Suzanne";

/** Shown when a page crashes. The crash itself is reported by instrumentation-client.ts. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-16 text-center">
      <Suzanne size={96} mood="shook" />
      <h1 className="poster-title text-[clamp(2.4rem,12vw,3.6rem)] uppercase">File dropped</h1>
      <p className="text-lg font-bold leading-snug">
        Suzanne dropped this file on the floor. It has been noted in her own file. Try once more.
      </p>
      <button type="button" className="btn btn-pink w-full text-xl" onClick={() => retry()}>
        Try again
      </button>
      <Link href="/" className="btn w-full text-lg">
        Back to the front desk
      </Link>
    </div>
  );
}
