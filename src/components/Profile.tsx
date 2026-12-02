import { profile } from "@/data/profile";
import { Reveal, SectionHeader } from "./ui";

const spec = [
  ["Number", `#${profile.number}`],
  ["Team", "SKCT · CSE (AI & ML)"],
  ["Base", "Coimbatore, India"],
  ["CGPA", "8.15 / 10"],
  ["Languages", profile.languages.join(" · ")],
  ["Seeking", "Internships — DA · DS · ML"],
];

export function Profile() {
  return (
    <section id="profile" className="mx-auto max-w-7xl px-4 py-24 md:px-8 md:py-32">
      <SectionHeader sector="S1" index="01" kicker="Driver profile" title="Data-driven. Race-minded." />
      <div className="grid gap-10 lg:grid-cols-[1.3fr_1fr]">
        <Reveal>
          <p className="text-2xl leading-relaxed md:text-3xl">
            I&apos;m an <strong className="font-bold">AI &amp; ML engineering student</strong> who
            builds things end to end — from cleaning messy data, to training the model, to shipping
            the API and the interface that people actually use.
          </p>
          <p className="mt-6 text-lg leading-relaxed text-ink-muted">{profile.summary}</p>
          <p className="mt-6 text-lg leading-relaxed text-ink-muted">
            Motorsport is where my two obsessions meet: it&apos;s the most data-dense sport on the
            planet, and every tenth of a second has a story hiding in the numbers. Finding that story
            is what I do.
          </p>
        </Reveal>
        <Reveal delay={0.1}>
          <dl className="overflow-hidden rounded-xl border border-line">
            <div className="flex items-center justify-between bg-carbon px-5 py-3 text-paper">
              <span className="font-mono text-xs uppercase tracking-[0.2em]">Driver spec sheet</span>
              <span className="font-mono text-xs text-rosso">● LIVE</span>
            </div>
            {spec.map(([k, v]) => (
              <div
                key={k}
                className="flex items-baseline justify-between gap-4 border-t border-line px-5 py-4 first-of-type:border-0"
              >
                <dt className="font-mono text-xs uppercase tracking-[0.16em] text-ink-muted">{k}</dt>
                <dd className="text-right font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
        </Reveal>
      </div>
    </section>
  );
}
