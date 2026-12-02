"use client";

import { motion, useMotionValue, useSpring, useTransform } from "motion/react";
import { profile, stats } from "@/data/profile";
import { useIntroDone } from "@/lib/hooks";
import { CountUp, Magnetic } from "./fx";
import { Helmet } from "./Helmet";

export function Hero() {
  const go = useIntroDone();
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-1, 1], [10, -10]), { stiffness: 120, damping: 14 });
  const ry = useSpring(useTransform(mx, [-1, 1], [-14, 14]), { stiffness: 120, damping: 14 });
  const tx = useSpring(useTransform(mx, [-1, 1], [-18, 18]), { stiffness: 80, damping: 16 });

  return (
    <section
      id="top"
      className="paper-grid relative overflow-hidden pt-28 pb-16 md:pt-32 md:pb-20"
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        mx.set(((e.clientX - r.left) / r.width) * 2 - 1);
        my.set(((e.clientY - r.top) / r.height) * 2 - 1);
      }}
    >
      {/* giant background number */}
      <motion.span
        aria-hidden
        style={{ x: tx }}
        className="pointer-events-none absolute -right-10 top-10 select-none text-[34rem] font-black leading-none text-transparent md:text-[46rem]"
      >
        <span style={{ WebkitTextStroke: "2px var(--line)" }}>13</span>
      </motion.span>

      <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 md:px-8 lg:grid-cols-[1.15fr_1fr]">
        <div>
          <motion.p
            initial={{ opacity: 0 }}
            animate={go ? { opacity: 1 } : {}}
            className="flex items-center gap-3 font-mono text-xs uppercase tracking-[0.25em] text-ink-muted"
          >
            <span className="h-2 w-2 animate-pulse rounded-full bg-rosso" />
            On the grid · P1 for internships
          </motion.p>

          <h1 className="mt-6 overflow-hidden pb-2 text-[15vw] font-black uppercase leading-[0.85] tracking-tighter sm:text-8xl lg:text-[8.5rem]">
            {"EAHIYA".split("").map((ch, i) => (
              <motion.span
                key={i}
                className="inline-block"
                initial={{ y: "110%", skewX: -12 }}
                animate={go ? { y: "0%", skewX: 0 } : {}}
                transition={{ duration: 0.7, delay: 0.05 * i, ease: [0.22, 1, 0.36, 1] }}
              >
                {ch}
              </motion.span>
            ))}{" "}
            <motion.span
              className="text-stroke inline-block"
              initial={{ x: -60, opacity: 0 }}
              animate={go ? { x: 0, opacity: 1 } : {}}
              transition={{ duration: 0.7, delay: 0.4 }}
            >
              A
            </motion.span>
            <motion.span
              className="inline-block text-rosso"
              initial={{ scale: 0 }}
              animate={go ? { scale: 1 } : {}}
              transition={{ type: "spring", delay: 0.6 }}
            >
              .
            </motion.span>
          </h1>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={go ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.6, delay: 0.5 }}
          >
            <p className="mt-6 font-mono text-sm uppercase tracking-[0.18em] text-ink">{profile.role}</p>
            <p className="mt-4 max-w-xl text-xl leading-relaxed text-ink-muted md:text-2xl">{profile.tagline}</p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Magnetic>
                <a
                  href="#garage"
                  className="inline-block rounded-md bg-rosso px-6 py-3.5 font-bold uppercase tracking-wide text-paper transition hover:bg-rosso-deep"
                >
                  Enter the garage →
                </a>
              </Magnetic>
              <Magnetic>
                <a
                  href="#hot-lap"
                  className="inline-block rounded-md border-2 border-carbon px-6 py-3 font-bold uppercase tracking-wide transition hover:bg-carbon hover:text-paper"
                >
                  Drive a hot lap ▸
                </a>
              </Magnetic>
            </div>
          </motion.div>
        </div>

        {/* Helmet */}
        <motion.div
          initial={{ opacity: 0, x: 120, rotate: 8 }}
          animate={go ? { opacity: 1, x: 0, rotate: 0 } : {}}
          transition={{ duration: 1, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="relative mx-auto w-full max-w-lg [perspective:900px]"
        >
          <motion.div style={{ rotateX: rx, rotateY: ry }} className="helmet-float">
            <Helmet className="h-auto w-full drop-shadow-[0_30px_40px_rgba(20,20,23,0.25)]" />
          </motion.div>
          <div className="mt-2 flex items-center justify-between border-t-2 border-carbon pt-3 font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted">
            <span>Driver · Eahiya A</span>
            <span className="text-rosso">#{profile.number}</span>
            <span>Coimbatore, IN</span>
          </div>
        </motion.div>
      </div>

      {/* Stat strip */}
      <div className="relative mx-auto mt-14 max-w-7xl px-4 md:px-8">
        <dl className="grid grid-cols-2 overflow-hidden rounded-xl border border-line bg-paper md:grid-cols-4">
          {stats.map((s, i) => (
            <div
              key={s.label}
              className={`p-5 md:p-6 ${i % 2 ? "border-l" : ""} ${i > 1 ? "border-t md:border-t-0" : ""} ${
                i === 2 ? "md:border-l" : ""
              } border-line`}
            >
              <dt className="font-mono text-[11px] uppercase tracking-[0.18em] text-ink-muted">{s.label}</dt>
              <dd className="mt-1 text-3xl font-black md:text-4xl">
                <CountUp value={s.value} />
                <span className="text-lg text-ink-faint">{s.unit}</span>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
