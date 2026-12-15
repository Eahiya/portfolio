import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd, profilePage } from "@/components/JsonLd";
import { PrintButton } from "@/components/PrintButton";
import { SubPage } from "@/components/SubPage";
import { siteUrl } from "@/lib/site";
import { certifications, podium, profile, projects, skillGroups, stats } from "@/data/profile";

export const metadata: Metadata = {
  title: "Quick look",
  description: `${profile.name} on one page: ${profile.role}. Top projects, skills, results and CV.`,
  alternates: { canonical: "/quick-look" },
};

const top = projects.slice(0, 3);

export default function QuickLook() {
  return (
    <SubPage back={{ href: "/", label: "Full portfolio" }}>
      <JsonLd data={profilePage("/quick-look")} />
      <div className="mx-auto max-w-7xl px-4 pb-20 pt-10 md:px-8 md:pt-14 print:max-w-none print:p-0">
        {/* Who */}
        <div className="grid gap-8 md:grid-cols-[1.3fr_1fr] md:items-end print:grid-cols-[1.3fr_1fr] print:items-end print:gap-6">
          <div>
            <p className="label flex items-center gap-3">
              <span className="h-[7px] w-[7px] rounded-full bg-rosso" />
              Quick look
              <span className="text-ink-muted">{profile.location}</span>
            </p>
            <h1 className="headline mt-4 text-[clamp(3.2rem,8vw,6.5rem)] leading-[0.88] print:text-6xl">
              {profile.name} <span className="text-rosso">#{profile.number}</span>
            </h1>
            <p className="mt-3 text-xl font-semibold md:text-2xl">{profile.role}</p>
            <p className="mt-4 max-w-2xl leading-relaxed text-ink-muted print:text-sm">{profile.summary}</p>
          </div>
          <div className="space-y-4">
            <div className="rounded-[14px] bg-carbon p-5 text-paper print:border print:border-ink print:bg-transparent print:p-4 print:text-ink">
              <p className="label text-on-carbon-muted print:text-ink-muted">Looking for</p>
              <p className="mt-2 text-lg font-semibold leading-snug">{profile.seeking}</p>
            </div>
            {/* On paper the buttons become plain contact details. */}
            <ul className="hidden space-y-0.5 text-sm print:block">
              <li>{profile.email}</li>
              <li>{profile.linkedin.replace("https://www.", "")}</li>
              <li>{profile.github.replace("https://", "")}</li>
              <li>{siteUrl.replace(/^https?:\/\//, "")}</li>
            </ul>
            <div className="flex flex-wrap gap-2 print:hidden">
              <a
                href={profile.resume}
                download
                className="label rounded-[10px] bg-rosso px-5 py-3 text-paper hover:bg-rosso-deep"
              >
                Download CV ↓
              </a>
              <a
                href={`mailto:${profile.email}`}
                className="label rounded-[10px] border border-ink px-5 py-3 hover:bg-carbon hover:text-paper"
              >
                Email
              </a>
              <a
                href={profile.linkedin}
                target="_blank"
                rel="noreferrer"
                className="label rounded-[10px] border border-ink px-5 py-3 hover:bg-carbon hover:text-paper"
              >
                LinkedIn ↗
              </a>
              <a
                href={profile.github}
                target="_blank"
                rel="noreferrer"
                className="label rounded-[10px] border border-ink px-5 py-3 hover:bg-carbon hover:text-paper"
              >
                GitHub ↗
              </a>
              <PrintButton className="label rounded-[10px] border border-ink px-5 py-3 hover:bg-carbon hover:text-paper" />
            </div>
          </div>
        </div>

        {/* Numbers */}
        <ul className="mt-10 grid grid-cols-2 border-y border-ink/30 md:grid-cols-4 print:mt-6 print:grid-cols-4">
          {stats.map((s) => (
            <li
              key={s.label}
              className="border-ink/30 py-4 pr-4 print:py-2 [&:not(:first-child)]:md:border-l [&:not(:first-child)]:md:pl-5 [&:not(:first-child)]:print:border-l [&:not(:first-child)]:print:pl-4"
            >
              <p className="headline text-5xl print:text-4xl">
                {s.value}
                <span className="text-2xl text-ink-muted">{s.unit}</span>
              </p>
              <p className="label mt-1 text-ink-muted">{s.label}</p>
            </li>
          ))}
        </ul>

        {/* Projects */}
        <section className="mt-10 print:mt-6">
          <h2 className="label text-ink-muted">Top projects</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-3 print:mt-2 print:grid-cols-3 print:gap-3">
            {top.map((p) => (
              <Link
                key={p.slug}
                href={`/projects/${p.slug}`}
                className="group flex flex-col rounded-[14px] border border-line bg-paper p-5 transition hover:border-ink print:break-inside-avoid print:p-3"
              >
                <p className="label text-ink-muted">
                  {p.category} · {p.date}
                </p>
                <h3 className="headline mt-3 text-3xl leading-none transition group-hover:text-rosso print:mt-2 print:text-2xl">
                  {p.name}
                </h3>
                <p className="mt-3 flex-1 text-[15px] leading-relaxed text-ink-muted print:mt-2 print:text-xs">
                  {p.summary}
                </p>
                <div className="mt-4 flex items-end justify-between gap-3">
                  <div>
                    <p className="headline text-4xl">{p.metric.value}</p>
                    <p className="text-xs text-ink-muted">{p.metric.label}</p>
                  </div>
                  <span className="label text-rosso print:hidden">Case study →</span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Skills + results */}
        <div className="mt-10 grid gap-10 md:grid-cols-[1.4fr_1fr] print:mt-6 print:grid-cols-[1.4fr_1fr] print:gap-6 print:text-sm">
          <section>
            <h2 className="label text-ink-muted">Skills</h2>
            <dl className="mt-4 divide-y divide-line border-y border-line">
              {skillGroups.map((g) => (
                <div
                  key={g.channel}
                  className="grid gap-1 py-3 sm:grid-cols-[13rem_1fr] print:grid-cols-[9rem_1fr] print:py-1.5"
                >
                  <dt className="font-semibold">{g.name}</dt>
                  <dd className="text-ink-muted">{g.skills.map((s) => s.name).join(" · ")}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section>
            <h2 className="label text-ink-muted">Results</h2>
            <ul className="mt-4 space-y-3">
              {podium.map((r) => (
                <li key={r.title} className="flex gap-4">
                  <span className="headline w-8 shrink-0 text-3xl text-rosso">P{r.place}</span>
                  <div>
                    <p className="font-semibold">{r.title}</p>
                    <p className="text-sm text-ink-muted">{r.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-6 text-sm text-ink-muted">
              <span className="font-semibold text-ink">{certifications.length} certifications</span>, including{" "}
              {certifications
                .slice(0, 2)
                .map((c) => `${c.name} (${c.issuer})`)
                .join(" and ")}
              .
            </p>
          </section>
        </div>
      </div>
    </SubPage>
  );
}
