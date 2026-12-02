import { projects, type Project } from "@/data/profile";
import { Reveal, SectionHeader } from "./ui";

function Links({ p }: { p: Project }) {
  if (!p.live && !p.repo)
    return (
      <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-faint">
        Links coming soon
      </span>
    );
  return (
    <div className="flex gap-2">
      {p.live && (
        <a
          href={p.live}
          target="_blank"
          rel="noreferrer"
          className="rounded-md bg-rosso px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-paper hover:bg-rosso-deep"
        >
          Live ↗
        </a>
      )}
      {p.repo && (
        <a
          href={p.repo}
          target="_blank"
          rel="noreferrer"
          className="rounded-md border border-carbon px-3 py-1.5 text-xs font-bold uppercase tracking-wide hover:bg-carbon hover:text-paper"
        >
          Code ↗
        </a>
      )}
    </div>
  );
}

function Featured({ p, i }: { p: Project; i: number }) {
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-paper transition hover:border-carbon hover:shadow-xl">
      <div className="flex items-center justify-between bg-carbon px-6 py-3 text-paper">
        <span className="font-mono text-xs uppercase tracking-[0.2em]">
          Setup sheet · P{String(i + 1).padStart(2, "0")}
        </span>
        <span className="font-mono text-xs text-on-carbon-muted">{p.date}</span>
      </div>
      <div className="flex flex-1 flex-col p-6 md:p-8">
        <span className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-rosso">
          {p.category}
        </span>
        <h3 className="mt-2 text-2xl font-black uppercase leading-tight tracking-tight md:text-3xl">
          {p.name}
        </h3>
        <p className="mt-3 text-lg text-ink-muted">{p.summary}</p>
        <ul className="mt-5 space-y-2.5">
          {p.bullets.map((b) => (
            <li key={b} className="flex gap-3 text-[15px] leading-relaxed">
              <span className="mt-2 h-1.5 w-3 shrink-0 bg-rosso" />
              {b}
            </li>
          ))}
        </ul>
        <div className="mt-auto flex flex-wrap items-end justify-between gap-6 pt-8">
          <div>
            <div className="text-5xl font-black tracking-tight tabular">{p.metric.value}</div>
            <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-muted">
              {p.metric.label}
            </div>
          </div>
          <Links p={p} />
        </div>
        <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-5">
          {p.stack.map((s) => (
            <span key={s} className="rounded-sm bg-paper-2 px-2 py-1 font-mono text-[11px] uppercase tracking-wide">
              {s}
            </span>
          ))}
        </div>
      </div>
    </article>
  );
}

function Compact({ p, i }: { p: Project; i: number }) {
  return (
    <article className="flex h-full flex-col rounded-xl border border-line bg-paper p-5 transition hover:-translate-y-1 hover:border-carbon">
      <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.16em] text-ink-muted">
        <span>P{String(i + 1).padStart(2, "0")} · {p.category}</span>
        <span>{p.date}</span>
      </div>
      <h3 className="mt-3 text-lg font-bold uppercase leading-snug tracking-tight">{p.name}</h3>
      <p className="mt-2 text-sm leading-relaxed text-ink-muted">{p.summary}</p>
      <div className="mt-auto pt-5">
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-black tabular">{p.metric.value}</span>
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">{p.metric.label}</span>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {p.stack.map((s) => (
            <span key={s} className="rounded-sm bg-paper-2 px-1.5 py-0.5 font-mono text-[10px] uppercase">
              {s}
            </span>
          ))}
        </div>
        <div className="mt-4">
          <Links p={p} />
        </div>
      </div>
    </article>
  );
}

export function Garage() {
  const featured = projects.filter((p) => p.featured);
  const rest = projects.filter((p) => !p.featured);
  return (
    <section id="garage" className="border-y border-line bg-paper-2/50">
      <div className="mx-auto max-w-7xl px-4 py-24 md:px-8 md:py-32">
        <SectionHeader
          sector="S2"
          index="04"
          kicker="The garage"
          title="Built, tuned, shipped."
          intro="Two headline builds from the motorsport programme, followed by the rest of the grid."
        />
        <div className="grid gap-6 lg:grid-cols-2">
          {featured.map((p, i) => (
            <Reveal key={p.slug} delay={i * 0.08}>
              <Featured p={p} i={i} />
            </Reveal>
          ))}
        </div>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {rest.map((p, i) => (
            <Reveal key={p.slug} delay={i * 0.06}>
              <Compact p={p} i={i + featured.length} />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
