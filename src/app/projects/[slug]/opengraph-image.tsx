import { projects } from "@/data/profile";
import { ogCard, ogSize } from "@/lib/og";

export const alt = "Project case study by Eahiya A";
export const size = ogSize;
export const contentType = "image/png";

export function generateStaticParams() {
  return projects.map((p) => ({ slug: p.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = projects.find((x) => x.slug === slug) ?? projects[0];
  return ogCard({
    kicker: `Case study · ${p.category}`,
    title: p.name,
    sub: `${p.metric.value} ${p.metric.label}`,
  });
}
