import { after } from "next/server";
import { clientIpHash, sameOrigin } from "@/lib/request";
import { count, logError } from "@/lib/stats";
import { memoryLimit } from "@/lib/store";

const clip = (value: unknown, max: number) => (typeof value === "string" ? value.slice(0, max) : "");

/** Receives an error that happened in someone's browser, so it can be read later. */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return new Response(null, { status: 403 });
  if (!memoryLimit(`log:${clientIpHash(request)}`, 10, 60)) return new Response(null, { status: 429 });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const message = clip(body?.message, 300);
  if (!message) return new Response(null, { status: 400 });
  // The path only, never the query string.
  const path = clip(body?.path, 120).split("?")[0];
  const detail = [clip(body?.stack, 600), clip(request.headers.get("user-agent"), 160)].filter(Boolean).join(" | ");
  console.error("[client]", JSON.stringify({ message, path, detail }));
  after(async () => {
    await logError({ at: new Date().toISOString(), where: "client", message, path, detail });
    await count("error_client");
  });
  return new Response(null, { status: 204 });
}
