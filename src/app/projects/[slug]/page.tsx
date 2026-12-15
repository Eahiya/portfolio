import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Poster } from "@/components/Chapters";
import { JsonLd, person } from "@/components/JsonLd";
import { SubPage } from "@/components/SubPage";
import { siteUrl } from "@/lib/site";
import { profile, projects } from "@/data/profile";

export function generateStaticParams() {
  return projects.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/projects/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const p = projects.find((x) => x.slug === slug);
  if (!p) return {};
  return {
    title: p.name,
    description: p.summary,
    alternates: { canonical: `/projects/${p.slug}` },
    openGraph: { title: `${p.name} — case study`, description: p.summary, type: "article" },
  };
}

function Block({ n, title, children }: { n: string; title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-ink/30 pt-4">
      <p className="label flex items-center gap-3">
        <span className="h-[7px] w-[7px] rounded-full bg-rosso" />
        {n}
        <span className="text-ink-muted">{title}</span>
      </p>
      <div className="mt-5 text-lg leading-relaxed">{children}</div>
    </section>
  );
}

function List({ items }: { items: string[] }) {
  return (
    <ul className="space-y-3">
      {items.map((b) => (
        <li key={b} className="flex gap-3">
          <span className="mt-3 h-1.5 w-3 shrink-0 bg-rosso" />
          {b}
        </li>
      ))}
    </ul>
  );
}

export default async function CaseStudy({ params }: PageProps<"/projects/[slug]">) {
  const { slug } = await params;
  const i = projects.findIndex((x) => x.slug === slug);
  if (i < 0) notFound();
  const p = projects[i];
  const next = projects[(i + 1) % projects.length];

  const approach = p.approach ?? p.bullets;
  const results = p.results ?? [`${p.metric.value} — ${p.metric.label}.`];

  return (
    <SubPage back={{ href: "/#projects", label: "All projects" }}>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CreativeWork",
          name: p.name,
          description: p.summary,
          url: `${siteUrl}/projects/${p.slug}`,
          genre: p.category,
          keywords: p.stack.join(", "),
          author: person,
          ...(p.live || p.repo ? { sameAs: [p.live, p.repo].filter(Boolean) } : {}),
        }}
      />
      <article className="mx-auto max-w-7xl px-4 pb-24 pt-12 md:px-8 md:pt-20">
        <p className="label flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="text-rosso">Case study {String(i + 1).padStart(2, "0")}</span>
          {p.category}
          <span className="text-ink-muted">{p.date}</span>
        </p>
        <h1 className="headline mt-5 max-w-5xl text-[clamp(3rem,8vw,7rem)] leading-[0.9]">{p.name}</h1>
        <p className="mt-6 max-w-3xl text-xl leading-snug md:text-2xl">{p.summary}</p>

        <div className="mt-8 flex flex-wrap items-center gap-2">
          {p.live && (
            <a
              href={p.live}
              target="_blank"
              rel="noreferrer"
              className="label rounded-[10px] bg-rosso px-4 py-2.5 text-paper hover:bg-rosso-deep"
            >
              Live ↗
            </a>
          )}
          {p.repo && (
            <a
              href={p.repo}
              target="_blank"
              rel="noreferrer"
              className="label rounded-[10px] border border-ink px-4 py-2.5 hover:bg-carbon hover:text-paper"
            >
              Code ↗
            </a>
          )}
          <ul className="flex flex-wrap gap-1.5">
            {p.stack.map((s) => (
              <li key={s} className="rounded-md bg-paper-2 px-2.5 py-1 text-[13px] font-semibold">
                {s}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative mt-12 aspect-[4/3] overflow-hidden rounded-[18px] md:aspect-[21/9]">
          {p.image ? (
            <Image
              src={p.image}
              alt={`${p.name} screenshot`}
              fill
              priority
              sizes="(max-width: 1280px) 92vw, 1200px"
              className="object-cover"
            />
          ) : (
            <Poster p={p} />
          )}
        </div>

        <div className="mt-16 grid gap-12 md:grid-cols-3 md:gap-10">
          <Block n="01" title="The problem">
            <p>{p.problem ?? p.summary}</p>
          </Block>
          <Block n="02" title="The approach">
            {approach.length ? <List items={approach} /> : <p className="text-ink-muted">Details coming soon.</p>}
          </Block>
          <Block n="03" title="The result">
            <p className="headline text-7xl">{p.metric.value}</p>
            <p className="label mt-1 text-ink-muted">{p.metric.label}</p>
            <div className="mt-6">
              <List items={results} />
            </div>
          </Block>
        </div>

        {p.screenshots && p.screenshots.length > 0 && (
          <section className="mt-20">
            <p className="label text-ink-muted">Screenshots</p>
            <div className="mt-5 grid gap-6 md:grid-cols-2">
              {p.screenshots.map((s) => (
                <figure key={s.src}>
                  <div className="relative aspect-[16/10] overflow-hidden rounded-[14px] bg-paper-2">
                    <Image
                      src={s.src}
                      alt={s.caption}
                      fill
                      sizes="(max-width: 768px) 92vw, 46vw"
                      className="object-cover"
                    />
                  </div>
                  <figcaption className="mt-2 text-sm text-ink-muted">{s.caption}</figcaption>
                </figure>
              ))}
            </div>
          </section>
        )}

        <nav className="mt-24 grid gap-4 border-t border-ink/30 pt-6 md:grid-cols-2">
          <Link href={`/projects/${next.slug}`} className="group">
            <p className="label text-ink-muted">Next case study →</p>
            <p className="headline mt-2 text-4xl transition group-hover:text-rosso md:text-5xl">{next.name}</p>
          </Link>
          <div className="flex flex-wrap items-end gap-2 md:justify-end">
            <a
              href={`mailto:${profile.email}`}
              className="label rounded-[10px] border border-ink px-4 py-2.5 hover:bg-carbon hover:text-paper"
            >
              Email me
            </a>
            <Link
              href="/quick-look"
              className="label rounded-[10px] bg-carbon px-4 py-2.5 text-paper hover:bg-carbon-2"
            >
              Quick look
            </Link>
          </div>
        </nav>
      </article>
    </SubPage>
  );
}
