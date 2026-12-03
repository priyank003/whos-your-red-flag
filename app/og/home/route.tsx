import { connection } from "next/server";
import { homeArt, renderShareImage } from "@/lib/og";
import { siteHost } from "@/lib/site";

/** Link preview for the home page and any page without its own image. */
export async function GET() {
  await connection();
  return renderShareImage(homeArt(siteHost()), "card");
}
