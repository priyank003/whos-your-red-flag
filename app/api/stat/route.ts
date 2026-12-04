import { after } from "next/server";
import { clientIpHash, sameOrigin } from "@/lib/request";
import { CLIENT_EVENTS, count, visitor, type StatEvent } from "@/lib/stats";
import { memoryLimit } from "@/lib/store";

const ALLOWED = new Set<string>(CLIENT_EVENTS);

/** Counts one thing a browser did. The body is just the event's name. */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return new Response(null, { status: 403 });
  const event = (await request.text().catch(() => "")).trim().slice(0, 24);
  if (!ALLOWED.has(event)) return new Response(null, { status: 400 });
  const ip = clientIpHash(request);
  if (!memoryLimit(`stat:${ip}`, 90, 60)) return new Response(null, { status: 429 });
  after(async () => {
    await count(event as StatEvent);
    if (event === "visit") await visitor(ip);
  });
  return new Response(null, { status: 204 });
}
