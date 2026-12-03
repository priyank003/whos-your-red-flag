import type { Metadata } from "next";
import { NameRoute, nameMetadata } from "@/components/NameRoute";
import { CURATED_SLUGS } from "@/lib/names";

type Props = PageProps<"/n/[name]">;

/** The 300 hand-written names are built ahead of time. Any other name is built on first visit and cached. */
export function generateStaticParams() {
  return CURATED_SLUGS.map((name) => ({ name }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return nameMetadata((await params).name, "name");
}

export default function NamePage({ params }: Props) {
  return <NameRoute params={params} mode="name" />;
}
