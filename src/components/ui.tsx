"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

export function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

export function SectionHeader({
  sector,
  index,
  kicker,
  title,
  intro,
  onCarbon = false,
}: {
  sector: string;
  index: string;
  kicker: string;
  title: string;
  intro?: string;
  onCarbon?: boolean;
}) {
  return (
    <Reveal className="mb-10 md:mb-14">
      <div
        className={`flex items-center gap-3 font-mono text-xs uppercase tracking-[0.2em] ${
          onCarbon ? "text-on-carbon-muted" : "text-ink-muted"
        }`}
      >
        <span className="rounded-sm bg-rosso px-1.5 py-0.5 font-semibold text-paper">{sector}</span>
        <span className="font-bold text-ink-faint">T{Number(index)}</span>
        <span className={`h-px flex-1 ${onCarbon ? "bg-line-carbon" : "bg-line"}`} />
        <span>{kicker}</span>
      </div>
      <h2 className="mt-5 text-4xl font-black uppercase leading-[0.95] tracking-tight md:text-6xl">
        {title}
      </h2>
      {intro && (
        <p
          className={`mt-4 max-w-2xl text-lg ${
            onCarbon ? "text-on-carbon-muted" : "text-ink-muted"
          }`}
        >
          {intro}
        </p>
      )}
    </Reveal>
  );
}
