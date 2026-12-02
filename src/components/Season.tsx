import { certifications, otherAwards, podium, timeline } from "@/data/profile";
import { Reveal, SectionHeader } from "./ui";

const heights: Record<number, string> = { 1: "h-40", 2: "h-28", 3: "h-20" };

export function Season() {
  const order = [podium[1], podium[0], podium[2]]; // 2 · 1 · 3
  return (
    <section id="season" className="mx-auto max-w-7xl px-4 py-24 md:px-8 md:py-32">
      <SectionHeader sector="S3" index="06" kicker="Season review" title="Results & standings." />

      {/* Podium */}
      <Reveal>
        <div className="grid grid-cols-3 items-end gap-2 md:gap-4">
          {order.map((p) => (
            <div key={p.place} className="flex flex-col">
              <div className="mb-3 px-1 text-center">
                <p className="text-base font-black uppercase leading-tight md:text-2xl">{p.title}</p>
                <p className="mt-1 text-xs text-ink-muted md:text-sm">{p.detail}</p>
              </div>
              <div
                className={`${heights[p.place]} flex items-start justify-center rounded-t-lg pt-3 ${
                  p.place === 1 ? "bg-rosso text-paper" : "carbon"
                }`}
              >
                <span className="font-mono text-3xl font-bold md:text-5xl">{p.place}</span>
              </div>
            </div>
          ))}
        </div>
      </Reveal>

      <div className="mt-16 grid gap-10 lg:grid-cols-2">
        {/* Classification: certifications */}
        <Reveal>
          <h3 className="font-mono text-xs uppercase tracking-[0.2em] text-ink-muted">Classification · Certifications</h3>
          <ol className="mt-4 overflow-hidden rounded-xl border border-line">
            {certifications.map((c, i) => (
              <li key={c.name} className="grid grid-cols-[3rem_1fr_auto] items-center gap-3 border-t border-line px-4 py-3.5 first:border-0">
                <span className="font-mono text-sm font-bold text-ink-muted">P{i + 1}</span>
                <span>
                  <span className="block font-semibold leading-snug">{c.name}</span>
                  <span className="text-sm text-ink-muted">{c.issuer}</span>
                </span>
                <span className="font-mono text-xs text-ink-faint tabular">{c.date}</span>
              </li>
            ))}
          </ol>
        </Reveal>

        <div className="space-y-10">
          <Reveal delay={0.08}>
            <h3 className="font-mono text-xs uppercase tracking-[0.2em] text-ink-muted">Career timeline</h3>
            <ol className="relative mt-4 border-l-2 border-carbon pl-6">
              {timeline.map((t, i) => (
                <li key={t.title} className="relative pb-8 last:pb-0">
                  <span
                    className={`absolute -left-[33px] top-1 h-4 w-4 rounded-full border-4 border-paper ${
                      i === 0 ? "bg-rosso" : "bg-carbon"
                    }`}
                  />
                  <p className="font-mono text-xs uppercase tracking-[0.16em] text-ink-muted">{t.date}</p>
                  <p className="mt-1 text-xl font-bold uppercase tracking-tight">{t.title}</p>
                  <p className="text-ink-muted">{t.org}</p>
                  <p className="mt-1 font-mono text-sm font-semibold">{t.detail}</p>
                </li>
              ))}
            </ol>
          </Reveal>
          <Reveal delay={0.12}>
            <h3 className="font-mono text-xs uppercase tracking-[0.2em] text-ink-muted">Also on the board</h3>
            <ul className="mt-4 space-y-3">
              {otherAwards.map((a) => (
                <li key={a} className="flex gap-3">
                  <span className="mt-2 h-1.5 w-3 shrink-0 bg-carbon" />
                  <span>{a}</span>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
