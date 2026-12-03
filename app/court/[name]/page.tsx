import type { Metadata } from "next";
import { NameRoute, nameMetadata } from "@/components/NameRoute";

type Props = PageProps<"/court/[name]">;

/** The courtroom link: the name page opened on the courtroom, with its own link preview. One sample is built ahead of time; the rest are built on first visit and cached. */
export function generateStaticParams() {
  return [{ name: "shreya" }];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return nameMetadata((await params).name, "court");
}

export default function CourtPage({ params }: Props) {
  return <NameRoute params={params} mode="court" />;
}
