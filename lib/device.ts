import { cookies } from "next/headers";
import type { NextResponse } from "next/server";

/**
 * The anonymous device id behind "one vote per device". It is a random UUID in
 * an httpOnly cookie; it identifies a browser, not a person.
 */
const DEVICE_COOKIE = "rfb_d";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export async function readDevice(): Promise<{ device: string; isNew: boolean }> {
  const existing = (await cookies()).get(DEVICE_COOKIE)?.value;
  if (existing && UUID.test(existing)) return { device: existing, isNew: false };
  return { device: crypto.randomUUID(), isNew: true };
}

export function rememberDevice(response: NextResponse, device: string): void {
  response.cookies.set(DEVICE_COOKIE, device, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 365,
    path: "/",
  });
}
