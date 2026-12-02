"use client";

import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { profile, stats } from "@/data/profile";

// Five start lights come on one by one, then go out together — lights out.
function StartLights({ onGo }: { onGo: () => void }) {
  const [lit, setLit] = useState(0);
  const [out, setOut] = useState(false);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timers: ReturnType<typeof setTimeout>[] = [];
    if (reduce) {
      timers.push(setTimeout(() => {
        setOut(true);
        onGo();
      }, 0));
      return () => timers.forEach(clearTimeout);
    }
    for (let i = 1; i <= 5; i++) timers.push(setTimeout(() => setLit(i), 250 + i * 330));
    timers.push(
      setTimeout(() => {
        setOut(true);
        onGo();
      }, 250 + 5 * 330 + 650)
    );
    return () => timers.forEach(clearTimeout);
  }, [onGo]);

  return (
    <div className="flex items-center gap-2" aria-hidden>
      {[1, 2, 3, 4, 5].map((i) => {
        const on = !out && lit >= i;
        return (
          <div key={i} className="flex flex-col gap-1 rounded-md bg-carbon p-1.5">
            {[0, 1].map((r) => (
              <span
                key={r}
                className="block h-3.5 w-3.5 rounded-full transition-all duration-100 md:h-4 md:w-4"
                style={{
                  background: on ? "var(--rosso)" : "var(--carbon-3)",
                  boxShadow: on ? "0 0 14px 2px rgba(212,0,0,0.75)" : "none",
                }}
              />
            ))}
          </div>
        );
      })}
    </div>
  );
}

export function Hero() {
  const [go, setGo] = useState(false);
  const onGo = useState(() => () => setGo(true))[0];

  return (
    <section id="top" className="paper-grid relative overflow-hidden pt-28 pb-16 md:pt-36 md:pb-24">
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 md:px-8 lg:grid-cols-[1.25fr_1fr]">
        <div>
          <div className="flex flex-wrap items-center gap-4">
            <StartLights onGo={onGo} />
            <span className="font-mono text-xs uppercase tracking-[0.2em] text-ink-muted">
              {go ? "Lights out — away we go" : "Formation lap…"}
            </span>
          </div>

          <motion.h1
            initial={{ opacity: 0, x: -40 }}
            animate={go ? { opacity: 1, x: 0 } : {}}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="mt-8 text-[15vw] font-black uppercase leading-[0.82] tracking-tighter sm:text-8xl lg:text-[8.5rem]"
          >
            Eahiya <span className="text-stroke">A</span>
            <span className="text-rosso">.</span>
          </motion.h1>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={go ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.6, delay: 0.15 }}
          >
            <p className="mt-6 font-mono text-sm uppercase tracking-[0.18em] text-ink">
              <span className="mr-2 inline-block h-2 w-2 animate-pulse rounded-full bg-rosso align-middle" />
              {profile.role}
            </p>
            <p className="mt-4 max-w-xl text-xl leading-relaxed text-ink-muted md:text-2xl">
              {profile.tagline}
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <a
                href="#garage"
                className="rounded-md bg-rosso px-6 py-3.5 font-bold uppercase tracking-wide text-paper transition hover:bg-rosso-deep"
              >
                Enter the garage →
              </a>
              <a
                href="#contact"
                className="rounded-md border-2 border-carbon px-6 py-3 font-bold uppercase tracking-wide transition hover:bg-carbon hover:text-paper"
              >
                Box, box — contact
              </a>
            </div>
          </motion.div>
        </div>

        {/* Driver card */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={go ? { opacity: 1, scale: 1 } : {}}
          transition={{ duration: 0.7, delay: 0.1 }}
          className="relative mx-auto w-full max-w-md"
        >
          <div className="carbon relative aspect-[4/5] overflow-hidden rounded-2xl shadow-2xl">
            <span
              aria-hidden
              className="absolute -right-6 -top-10 select-none font-black leading-none text-transparent"
              style={{ fontSize: "17rem", WebkitTextStroke: "2px rgba(245,243,239,0.14)" }}
            >
              {profile.number}
            </span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/eahiya-mono.jpg"
              alt="Portrait of Eahiya A"
              className="absolute inset-0 h-full w-full object-cover object-top mix-blend-luminosity opacity-90 transition duration-500 hover:opacity-100"
              style={{
                maskImage: "linear-gradient(to bottom, black 60%, transparent 100%)",
                WebkitMaskImage: "linear-gradient(to bottom, black 60%, transparent 100%)",
              }}
            />
            <div className="absolute inset-x-0 bottom-0 p-5">
              <div className="stripe mb-3 h-2 w-24" />
              <div className="flex items-end justify-between">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-on-carbon-muted">
                    Driver · Coimbatore, IN
                  </p>
                  <p className="text-2xl font-black uppercase text-paper">Eahiya A</p>
                </div>
                <p className="font-mono text-5xl font-bold text-rosso">#{profile.number}</p>
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Stat strip */}
      <div className="mx-auto mt-16 max-w-7xl px-4 md:px-8">
        <dl className="grid grid-cols-2 overflow-hidden rounded-xl border border-line bg-paper md:grid-cols-4">
          {stats.map((s, i) => (
            <div
              key={s.label}
              className={`p-5 md:p-6 ${i % 2 ? "border-l" : ""} ${i > 1 ? "border-t md:border-t-0" : ""} ${
                i === 2 ? "md:border-l" : ""
              } border-line`}
            >
              <dt className="font-mono text-[11px] uppercase tracking-[0.18em] text-ink-muted">
                {s.label}
              </dt>
              <dd className="mt-1 text-3xl font-black md:text-4xl tabular">
                {s.value}
                <span className="text-lg text-ink-faint">{s.unit}</span>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
