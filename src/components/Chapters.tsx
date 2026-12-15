"use client";

import { motion, useMotionValue, useScroll, useTransform, type MotionValue } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "@/lib/hooks";
import { certifications, otherAwards, projects, type Project } from "@/data/profile";
import { pitTo } from "./Extras";
import { Field, Reveal, RevealWords, SectionHeader, TabCard } from "./ui";

/** Red livery slabs that sweep across as the section scrolls past. */
function Slabs({ flip = false, progress }: { flip?: boolean; progress?: MotionValue<number> }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress: own } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const scrollYProgress = progress ?? own;
  const x1 = useTransform(scrollYProgress, [0, 1], flip ? ["30%", "-25%"] : ["-30%", "25%"]);
  const x2 = useTransform(scrollYProgress, [0, 1], flip ? ["55%", "-10%"] : ["-55%", "10%"]);
  return (
    <div ref={ref} aria-hidden className={`pointer-events-none absolute inset-x-0 h-56 overflow-hidden ${flip ? "bottom-0" : "top-0"}`}>
      <motion.div
        style={{ x: x1, skewX: -32 }}
        className={`absolute h-36 w-[62%] bg-rosso ${flip ? "right-0 bottom-6" : "left-0 top-0"}`}
      />
      <motion.div
        style={{ x: x2, skewX: -32 }}
        className={`absolute h-3 w-[45%] bg-paper ${flip ? "right-[8%] bottom-0" : "left-[6%] top-40"}`}
      />
    </div>
  );
}

// Share of the pinned scroll spent holding still at each end, so the first
// word can be read before it moves and the last one before the page moves on.
// The opening hold is longer: the chapter wipe is still leaving during its start.
const HOLD = 0.12;
const HOLD_IN = 0.2;

/**
 * One sentence, read left to right: the section pins to the screen and the
 * scroll slides the line across until its last word is in view.
 */
export function Manifesto() {
  const ref = useRef<HTMLElement>(null);
  const textRef = useRef<HTMLParagraphElement>(null);
  const reduced = useReducedMotion();
  const dist = useMotionValue(0);
  const [height, setHeight] = useState<number | null>(null);

  useEffect(() => {
    const el = textRef.current;
    if (!el || reduced) return;
    const measure = () => {
      // scrollWidth includes the side padding, so the last word stops one gutter from the edge.
      const d = Math.max(0, el.scrollWidth - window.innerWidth);
      dist.set(d);
      // Roughly one pixel of scroll per pixel of travel, plus the two holds.
      setHeight(window.innerHeight + d / (1 - HOLD - HOLD_IN));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("resize", measure);
    document.fonts?.ready.then(measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [reduced, dist]);

  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const x = useTransform([scrollYProgress, dist], ([p, d]: number[]) => {
    const t = Math.min(1, Math.max(0, (p - HOLD_IN) / (1 - HOLD - HOLD_IN)));
    return -t * d;
  });

  const backdrop = (
    <div aria-hidden className="absolute inset-0 opacity-60">
      <div className="absolute left-[10%] top-1/3 h-40 w-[70%] -rotate-3 rounded-full bg-rosso/25 blur-3xl" />
      <div className="absolute inset-0 bg-[repeating-linear-gradient(90deg,transparent_0_120px,rgba(245,243,239,0.035)_120px_121px)]" />
    </div>
  );

  if (reduced) {
    return (
      <section className="carbon relative overflow-hidden py-48 md:py-64" aria-label="Manifesto">
        {backdrop}
        <p className="headline relative px-6 text-[clamp(4rem,12vw,11rem)] leading-[0.9] text-paper md:px-12">
          Every tenth has a story in the data
        </p>
      </section>
    );
  }

  return (
    <section
      ref={ref}
      className="carbon relative"
      style={{ height: height ? `${height}px` : "320vh" }}
      aria-label="Manifesto"
    >
      <div className="sticky top-0 flex h-svh items-center overflow-hidden">
        {backdrop}
        <Slabs progress={scrollYProgress} />
        <motion.p
          ref={textRef}
          style={{ x }}
          className="headline relative whitespace-nowrap px-6 text-[clamp(6rem,19vw,17rem)] text-paper md:px-24"
        >
          Every tenth has a story in the data
        </motion.p>
        <Slabs flip progress={scrollYProgress} />
      </div>
    </section>
  );
}

/** Deterministic pseudo-telemetry trace (SVG path) seeded by a string. */
function trace(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const rnd = () => ((h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0) % 1000) / 1000;
  let y = 60;
  const pts: string[] = [];
  for (let i = 0; i < 48; i++) {
    y = Math.min(92, Math.max(18, y + (rnd() - 0.5) * 22));
    pts.push(`${i ? "L" : "M"}${(i / 47) * 400},${y.toFixed(1)}`);
  }
  return pts.join(" ");
}

/** Stand-in artwork until a project has a screenshot: its key number over a telemetry trace. */
export function Poster({ p }: { p: Project }) {
  const d = useMemo(() => trace(p.slug), [p.slug]);
  return (
    <div className="carbon relative flex h-full flex-col justify-between overflow-hidden p-6 md:p-8">
      <svg viewBox="0 0 400 110" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-1/2 w-full" aria-hidden>
        <path d={`${d} L400,110 L0,110 Z`} fill="rgba(212,0,0,0.16)" />
        <path d={d} fill="none" stroke="var(--rosso)" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
      </svg>
      <span className="label relative text-on-carbon-muted">{p.category}</span>
      <div className="relative">
        <p className="headline text-[clamp(5rem,12vw,10rem)] text-paper">{p.metric.value}</p>
        <p className="label mt-2 text-on-carbon-muted">{p.metric.label}</p>
      </div>
    </div>
  );
}

function Links({ p }: { p: Project }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Link
        href={`/projects/${p.slug}`}
        className="label rounded-[10px] bg-carbon px-4 py-2.5 text-paper hover:bg-carbon-2"
      >
        Case study →
      </Link>
      {p.live && (
        <a href={p.live} target="_blank" rel="noreferrer" className="label rounded-[10px] bg-rosso px-4 py-2.5 text-paper hover:bg-rosso-deep">
          Live ↗
        </a>
      )}
      {p.repo && (
        <a href={p.repo} target="_blank" rel="noreferrer" className="label rounded-[10px] border border-ink px-4 py-2.5 hover:bg-carbon hover:text-paper">
          Code ↗
        </a>
      )}
    </div>
  );
}

function Chapter({ p, i }: { p: Project; i: number }) {
  const flip = i % 2 === 1;
  return (
    <article className="relative isolate grid gap-y-8 md:grid-cols-12 md:gap-x-10">
      {/* Text column */}
      <Reveal className={`relative md:col-span-4 ${flip ? "md:order-2" : ""}`}>
        {/* big faint chapter number, behind the title */}
        <span
          aria-hidden
          className="headline pointer-events-none absolute -right-2 top-4 -z-10 select-none text-[12rem] leading-none text-ink/[0.06] md:text-[15rem]"
        >
          {String(i + 1).padStart(2, "0")}
        </span>
        <div className="h-px w-full bg-ink/40" />
        <p className="label mt-4 flex items-center gap-4">
          <span className="h-[7px] w-[7px] rounded-full bg-rosso" />
          Chapter {String(i + 1).padStart(2, "0")}
          <span className="text-ink-muted">{p.date}</span>
        </p>
        <h3 className="headline mt-6 text-5xl md:text-6xl">{p.name}</h3>
        <RevealWords className="mt-5 text-xl leading-snug" parts={[p.summary]} stagger={0.012} />
        {p.bullets.length > 0 && (
          <ul className="mt-5 space-y-2.5 text-[15px] leading-relaxed text-ink-muted">
            {p.bullets.map((b) => (
              <li key={b} className="flex gap-3">
                <span className="mt-2 h-1.5 w-3 shrink-0 bg-rosso" />
                {b}
              </li>
            ))}
          </ul>
        )}
        <div className="mt-6">
          <Links p={p} />
        </div>
      </Reveal>

      {/* Visual column */}
      <Reveal delay={0.08} className={`md:col-span-8 ${flip ? "md:order-1" : ""}`}>
        <div className="grid gap-5 sm:grid-cols-[1fr_15rem]">
          <div className="relative aspect-[4/3] overflow-hidden rounded-[14px] sm:aspect-auto sm:min-h-[22rem]">
            {p.image ? (
              <Image src={p.image} alt={`${p.name} screenshot`} fill sizes="(max-width: 768px) 92vw, 45vw" className="object-cover" />
            ) : (
              <Poster p={p} />
            )}
          </div>
          <TabCard tab="Spec" className="space-y-5 self-end p-4 pb-5">
            <Field label="Key metric">
              <p className="headline text-6xl">{p.metric.value}</p>
              <p className="mt-1 text-sm text-ink-muted">{p.metric.label}</p>
            </Field>
            <Field label="Stack">
              <ul className="flex flex-wrap gap-1.5">
                {p.stack.map((s) => (
                  <li key={s} className="rounded-md bg-paper px-2 py-0.5 text-[13px] font-semibold">
                    {s}
                  </li>
                ))}
              </ul>
            </Field>
          </TabCard>
        </div>
      </Reveal>
    </article>
  );
}

/** The career story, told through projects. */
export function Projects() {
  return (
    <section id="projects" className="mx-auto max-w-7xl px-4 py-24 md:px-8 md:py-36">
      <SectionHeader
        sector="S1"
        index="03"
        kicker="The career"
        title="Built, tuned, shipped."
        intro="Every project is a chapter: what I set out to do, how I built it, and the number that tells you it worked."
      />
      <div className="space-y-24 md:space-y-36">
        {projects.map((p, i) => (
          <Chapter key={p.slug} p={p} i={i} />
        ))}
      </div>
    </section>
  );
}

/** Finishing line. */
export function Certifications() {
  return (
    <section id="certifications" className="mx-auto max-w-7xl px-4 pb-24 md:px-8 md:pb-36">
      <SectionHeader sector="S2" index="04" kicker="Finishing line" title="Certifications." />
      <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
        {certifications.map((c, i) => (
          <Reveal key={c.name} delay={(i % 3) * 0.06}>
            <TabCard tab={c.issuer} className="flex h-[calc(100%-2rem)] flex-col justify-between gap-8 p-4 pb-5">
              <p className="headline text-4xl">{c.name}</p>
              <div className="flex items-end justify-between">
                <span className="flex flex-col gap-2">
                  <span className="label text-ink-muted">{c.date || "Completed"}</span>
                  {c.link && (
                    <a
                      href={c.link}
                      target="_blank"
                      rel="noreferrer"
                      className="label text-rosso underline-offset-4 hover:underline"
                      aria-label={`Verify ${c.name} (${c.issuer}) on Coursera`}
                    >
                      Verify ↗
                    </a>
                  )}
                </span>
                <span className="headline text-5xl text-ink/15">{String(i + 1).padStart(2, "0")}</span>
              </div>
            </TabCard>
          </Reveal>
        ))}
      </div>

      <Reveal delay={0.1} className="mt-14">
        <div className="h-px w-full max-w-sm bg-ink/40" />
        <p className="label mt-4 flex items-center gap-4">
          <span className="h-[7px] w-[7px] rounded-full bg-rosso" />
          Also on the board
        </p>
        <ul className="mt-6 grid gap-4 md:grid-cols-3">
          {otherAwards.map((a) => (
            <li key={a} className="border-t border-ink/30 pt-3 text-lg leading-snug">
              {a}
            </li>
          ))}
        </ul>
      </Reveal>
    </section>
  );
}

const PADDOCK = [
  { id: "data-lab", turn: "T5", title: "Data lab", line: "A lap simulated from physics, with live telemetry charts." },
  { id: "sculpture", turn: "3D", title: "The lap, sculpted", line: "The same lap as a 3D wall of speed you fly along." },
  { id: "strategy", turn: "T6", title: "Strategy", line: "Pick a pit plan and try to beat the optimiser." },
];

/** Divider between the story and the interactive sections. */
export function Paddock() {
  return (
    <section id="paddock" className="carbon relative overflow-hidden pb-24 pt-64 md:pb-32 md:pt-72">
      <Slabs />
      <div className="relative mx-auto max-w-7xl px-4 md:px-8">
        <Reveal>
          <div className="h-px w-full max-w-sm bg-on-carbon/40" />
          <p className="label mt-4 flex items-center gap-4">
            <span className="h-[7px] w-[7px] rounded-full bg-rosso" />
            The paddock
          </p>
          <h2 className="headline mt-6 text-[clamp(4.5rem,13vw,12rem)]">
            Now take <span className="text-rosso">the wheel.</span>
          </h2>
          <p className="mt-6 max-w-xl text-lg text-on-carbon-muted">
            You&apos;ve read the story. Everything below runs live in your browser: the same physics, data and models I
            build with, for you to simulate, explore and outsmart.
          </p>
        </Reveal>
        <div className="mt-14 grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
          {PADDOCK.map((c, i) => (
            <Reveal key={c.id} delay={i * 0.06}>
              <a
                href={`#${c.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  pitTo(c.id);
                }}
                className="group block"
              >
                <TabCard tab={c.turn} dark className="h-[calc(100%-2rem)] p-4 pb-5 transition group-hover:-translate-y-1">
                  <p className="headline text-4xl transition group-hover:text-rosso">{c.title}</p>
                  <p className="mt-3 text-sm text-on-carbon-muted">{c.line}</p>
                  <p className="label mt-6 text-paper">Go →</p>
                </TabCard>
              </a>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
