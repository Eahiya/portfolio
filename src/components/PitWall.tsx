"use client";

import { motion } from "motion/react";
import { skillGroups } from "@/data/profile";
import { Reveal, SectionHeader } from "./ui";

export function PitWall() {
  return (
    <section id="pit-wall" className="mx-auto max-w-7xl px-4 py-24 md:px-8 md:py-32">
      <SectionHeader
        sector="S2"
        index="03"
        kicker="Pit wall"
        title="The toolkit, on telemetry."
        intro="Five channels I monitor every day. The bars are my own read of where each skill sits right now."
      />
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {skillGroups.map((g, gi) => (
          <Reveal key={g.channel} delay={gi * 0.06}>
            <div className="h-full rounded-xl border border-line bg-paper p-5 transition hover:border-carbon">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-rosso">{g.channel}</span>
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-faint">
                  {g.skills.length} sensors
                </span>
              </div>
              <h3 className="mt-2 text-xl font-bold uppercase tracking-tight">{g.name}</h3>
              <ul className="mt-5 space-y-4">
                {g.skills.map((s, si) => (
                  <li key={s.name}>
                    <div className="flex justify-between text-sm">
                      <span className="font-semibold">{s.name}</span>
                      <span className="font-mono text-ink-muted tabular">{s.level}</span>
                    </div>
                    <div className="relative mt-1.5 h-2 overflow-hidden rounded-sm bg-paper-2">
                      {/* tick marks */}
                      <div
                        className="absolute inset-0 z-10"
                        style={{
                          backgroundImage:
                            "repeating-linear-gradient(90deg, transparent 0 calc(10% - 1px), var(--paper) calc(10% - 1px) 10%)",
                        }}
                      />
                      <motion.div
                        className="h-full bg-carbon"
                        initial={{ width: 0 }}
                        whileInView={{ width: `${s.level}%` }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.9, delay: 0.1 + si * 0.08, ease: [0.22, 1, 0.36, 1] }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        ))}
        <Reveal delay={0.3}>
          <div className="carbon flex h-full flex-col justify-between rounded-xl p-5">
            <span className="font-mono text-xs font-bold text-rosso">RADIO</span>
            <p className="mt-4 text-2xl font-bold leading-snug text-paper">
              &ldquo;Data in, decisions out. Python first, the right tool always.&rdquo;
            </p>
            <p className="mt-6 font-mono text-xs uppercase tracking-[0.16em] text-on-carbon-muted">
              Also fluent in English · Tamil · Hindi · Urdu
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
