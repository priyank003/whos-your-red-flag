import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Footer, Header, Ticker } from "@/components/Chrome";
import { siteUrl } from "@/lib/site";
import "./globals.css";

const baloo = localFont({
  variable: "--font-baloo",
  display: "swap",
  src: [
    { path: "../assets/fonts/baloo-2-latin-500-normal.woff2", weight: "500" },
    { path: "../assets/fonts/baloo-2-latin-700-normal.woff2", weight: "700" },
    { path: "../assets/fonts/baloo-2-latin-800-normal.woff2", weight: "800" },
  ],
});
const specialElite = localFont({
  variable: "--font-special-elite",
  display: "swap",
  src: "../assets/fonts/special-elite-latin-400-normal.woff2",
});
const rozha = localFont({
  variable: "--font-rozha",
  display: "swap",
  src: "../assets/fonts/rozha-one-latin-400-normal.woff2",
});
const caveat = localFont({
  variable: "--font-caveat",
  display: "swap",
  src: "../assets/fonts/caveat-latin-700-normal.woff2",
  weight: "700",
});

const description =
  "Type a first name and get an official-looking certificate of how big a red flag or green flag it is. Vote, fight on the leaderboard, and send it to the group chat. Satire, just for fun.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: "Who's Your Red Flag? Check any name",
    template: "%s | Who's Your Red Flag?",
  },
  description,
  applicationName: "Who's Your Red Flag?",
  openGraph: {
    type: "website",
    siteName: "Who's Your Red Flag?",
    title: "Who's Your Red Flag? Check any name",
    description,
    locale: "en_IN",
    images: [{ url: "/og/home", width: 1200, height: 630, alt: "Who's Your Red Flag? Check any name" }],
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#ffc21a",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en-IN"
      className={`${baloo.variable} ${specialElite.variable} ${rozha.variable} ${caveat.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <Header />
        <Ticker />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
