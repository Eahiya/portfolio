"use client";

import { motion, useInView } from "motion/react";
import Image from "next/image";
import { useRef } from "react";
import { certifications, podium, profile, projects, scorecard, skillGroups, timeline } from "@/data/profile";
import { CountUp } from "./fx";
import { Helmet3D } from "./Helmet3D";
import { Drift, Field, Reveal, RevealWords, TabCard } from "./ui";

/** Section 2: who I am, with the portrait. */
export function Driver() {
  return (
    <section id="driver" className="mx-auto max-w-7xl px-4 pt-24 pb-10 md:px-8 md:pt-36">
      <div className="grid gap-y-10 md:grid-cols-12 md:gap-x-8">
        <Reveal className="md:col-span-4">
          <div className="h-px w-full bg-ink/40" />
          <p className="label mt-4 flex items-center gap-4">
            <span className="h-[7px] w-[7px] rounded-full bg-rosso" />
            The engineer
          </p>
        </Reveal>

        <div className="md:col-span-8">
          <RevealWords
            className="text-[clamp(1.6rem,3.2vw,2.6rem)] leading-[1.15] tracking-tight"
            parts={[
              "Curiosity. Precision. Hard work. An",
              { b: "AI & ML engineering student" },
              "who builds things end to end: from cleaning messy data, to training the model, to shipping the API and the interface people actually use.",
            ]}
          />
        </div>

        <Reveal delay={0.1} className="md:col-span-5 md:col-start-5">
          <TabCard tab={`#${profile.number} · Coimbatore, IN`} className="!rounded-[18px] !rounded-tr-none p-3">
            <div className="relative aspect-[1027/1531] overflow-hidden rounded-[12px] bg-paper-3">
              <Image
                src="/images/eahiya-portrait.webp"
                alt="Portrait of Eahiya A"
                fill
                sizes="(max-width: 768px) 92vw, 34vw"
                className="object-cover grayscale transition duration-700 hover:scale-[1.03]"
              />
            </div>
          </TabCard>
        </Reveal>

        <Reveal delay={0.15} className="space-y-5 text-[15px] leading-relaxed md:col-span-3 md:self-end">
          <p>{profile.summary}</p>
          <p>
            Motorsport is where my two obsessions meet: it&apos;s the most data-dense sport on the planet, and every
            tenth of a second has a story hiding in the numbers. Finding that story is what I do.
          </p>
          <p className="label text-ink-muted">Seeking · {profile.seeking}</p>
          <a
            href={profile.resume}
            download
            className="label inline-flex items-center gap-3 rounded-[10px] bg-carbon px-5 py-3 text-paper transition hover:bg-rosso"
          >
            Download CV ↓
          </a>
        </Reveal>
      </div>
    </section>
  );
}

/** Section 3: the spec sheet — folder-tab cards for stats, skills and education. */
export function Stats() {
  const helmetRef = useRef<HTMLDivElement>(null);
  const helmetIn = useInView(helmetRef, { once: true, margin: "-20%" });

  return (
    <section id="stats" className="mx-auto max-w-7xl overflow-x-clip px-4 py-16 md:px-8 md:py-36">
      {/* Row 1: three staggered cards, each column drifting at its own speed */}
      <div className="grid items-start gap-6 md:grid-cols-3 md:gap-x-10 lg:gap-x-14">
        <Drift amount={40} className="md:mt-16">
          <Reveal>
            <TabCard tab="General info" className="space-y-6 p-4 pb-8">
              <Field label="Studying">
                <p className="headline text-4xl">B.E. CSE (AI &amp; ML)</p>
                <p className="mt-1 text-sm text-ink-muted">Sri Krishna College of Technology</p>
              </Field>
              <Field label="Base">
                <p className="headline text-4xl">Coimbatore, India</p>
              </Field>
              <Field label="Languages">
                <p className="headline text-3xl">{profile.languages.join(" · ")}</p>
              </Field>
              <Field label="Seeking">
                <p className="text-lg font-semibold leading-snug">{profile.seeking}</p>
              </Field>
            </TabCard>
          </Reveal>
        </Drift>

        <Drift amount={110} className="md:mt-32">
          <Reveal delay={0.08}>
            <TabCard tab="Stats" className="space-y-6 p-4 pb-8">
              {[
                ...scorecard,
                { value: String(projects.length), label: "Projects shipped" },
                {
                  value: String(certifications.length),
                  label: "Certifications",
                },
              ].map((s) => (
                <Field key={s.label} label={s.label}>
                  <p className="headline text-7xl tabular">
                    <CountUp value={s.value} />
                  </p>
                </Field>
              ))}
            </TabCard>
          </Reveal>
        </Drift>

        <Drift amount={-30}>
          <Reveal delay={0.16}>
            <TabCard tab="Racing info" className="space-y-6 p-4 pb-6">
              <Field label="Results">
                <ul className="space-y-3">
                  {podium.map((p) => (
                    <li key={p.title} className="flex gap-3">
                      <span
                        className={`headline grid h-8 w-8 shrink-0 place-items-center rounded-md text-xl ${
                          p.place === 1 ? "bg-rosso text-paper" : "bg-carbon text-paper"
                        }`}
                      >
                        P{p.place}
                      </span>
                      <span className="leading-tight">
                        <span className="block font-bold">{p.title}</span>
                        <span className="text-sm text-ink-muted">{p.detail}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </Field>
              <Field label="Number">
                <div ref={helmetRef} className="relative">
                  <Helmet3D play={helmetIn} />
                  <span className="headline pointer-events-none absolute -bottom-2 left-0 text-7xl text-rosso">
                    {profile.number}
                  </span>
                </div>
              </Field>
            </TabCard>
          </Reveal>
        </Drift>
      </div>

      {/* Row 2: skills + education */}
      <div className="mt-6 grid items-start gap-6 md:mt-28 md:gap-10 lg:grid-cols-3 lg:gap-14">
        <Drift amount={30} className="lg:col-span-2">
          <Reveal>
            <TabCard tab="Skills" className="p-4 pb-6 md:p-6">
              <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2 xl:grid-cols-3">
                {skillGroups.map((g, gi) => (
                  <Field key={g.channel} label={`${g.channel} · ${g.name}`}>
                    <ul className="flex flex-wrap gap-1.5">
                      {g.skills.map((s, si) => (
                        <motion.li
                          key={s.name}
                          initial={{ opacity: 0, y: 6 }}
                          whileInView={{ opacity: 1, y: 0 }}
                          viewport={{ once: true }}
                          transition={{ delay: gi * 0.05 + si * 0.04 }}
                          className="rounded-md bg-paper px-2.5 py-1 text-sm font-semibold"
                        >
                          {s.name}
                        </motion.li>
                      ))}
                    </ul>
                  </Field>
                ))}
              </div>
            </TabCard>
          </Reveal>
        </Drift>

        <Drift amount={90}>
          <Reveal delay={0.08}>
            <TabCard tab="Education" className="space-y-6 p-4 pb-6">
              {timeline.map((t) => (
                <Field key={t.title} label={t.date}>
                  <p className="headline text-3xl">{t.title}</p>
                  <p className="mt-1 text-sm text-ink-muted">{t.org}</p>
                  <p className="headline mt-3 text-5xl text-rosso">{t.detail.split(" · ")[0]}</p>
                  {t.detail.includes(" · ") && (
                    <p className="label mt-1 text-ink-muted">{t.detail.split(" · ").slice(1).join(" · ")}</p>
                  )}
                </Field>
              ))}
            </TabCard>
          </Reveal>
        </Drift>
      </div>
    </section>
  );
}
