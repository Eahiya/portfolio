"use client";

import { motion, useScroll, useTransform } from "motion/react";
import { useRef, useSyncExternalStore, type ReactNode } from "react";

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

const DRIFT_QUERY = "(min-width: 768px) and (prefers-reduced-motion: no-preference)";
const subscribeDrift = (l: () => void) => {
  const m = window.matchMedia(DRIFT_QUERY);
  m.addEventListener("change", l);
  return () => m.removeEventListener("change", l);
};

/**
 * Parallax for a column: as its section scrolls past, the content moves `amount` px
 * against the scroll (positive = arrives late and leaves early, negative = runs ahead),
 * so neighbouring columns travel at different speeds. Off on phones and for reduced motion.
 */
export function Drift({ amount, children, className }: { amount: number; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const on = useSyncExternalStore(subscribeDrift, () => window.matchMedia(DRIFT_QUERY).matches, () => false);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [amount, -amount]);
  return (
    <motion.div ref={ref} className={className} style={on ? { y } : undefined}>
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
  const muted = onCarbon ? "text-on-carbon-muted" : "text-ink-muted";
  return (
    <Reveal className="mb-10 md:mb-14">
      <div className={`h-px w-full max-w-sm ${onCarbon ? "bg-on-carbon/40" : "bg-ink/40"}`} />
      <div className={`label mt-4 flex items-center gap-4 ${onCarbon ? "text-on-carbon" : "text-ink"}`}>
        <span className="h-[7px] w-[7px] rounded-full bg-rosso" />
        <span>{kicker}</span>
        <span className={muted}>
          {sector} · T{Number(index)}
        </span>
      </div>
      <h2 className="headline mt-6 text-[min(3.75rem,15vw)] md:text-8xl lg:text-[8.5rem]">{title}</h2>
      {intro && <p className={`mt-5 max-w-2xl text-lg ${muted}`}>{intro}</p>}
    </Reveal>
  );
}

/** Grey card with a folder tab ("● LABEL") on its top-right edge. */
export function TabCard({
  tab,
  children,
  className = "",
  dark = false,
}: {
  tab: string;
  children: ReactNode;
  className?: string;
  dark?: boolean;
}) {
  return (
    <div className={`tab-card mt-8 ${dark ? "on-carbon" : ""} ${className}`}>
      <span className="tab label">{tab}</span>
      {children}
    </div>
  );
}

/** Label + hairline rule + content: one row inside a TabCard. */
export function Field({ label, children, dark = false }: { label: string; children: ReactNode; dark?: boolean }) {
  return (
    <div className={`border-t pt-2.5 ${dark ? "border-on-carbon/30" : "border-ink/30"}`}>
      <div className={`label !font-medium !tracking-[0.12em] ${dark ? "text-on-carbon-muted" : "text-ink-muted"}`}>{label}</div>
      <div className="mt-2">{children}</div>
    </div>
  );
}

/**
 * Words slide up out of a mask, one after another, when scrolled into view.
 * `parts`: plain strings, or { b: "..." } for bold runs.
 */
export function RevealWords({
  parts,
  className,
  stagger = 0.018,
}: {
  parts: (string | { b: string })[];
  className?: string;
  stagger?: number;
}) {
  const words = parts.flatMap((p) => {
    const bold = typeof p !== "string";
    return (bold ? p.b : p).split(/\s+/).filter(Boolean).map((w) => ({ w, bold }));
  });
  return (
    <motion.p
      className={className}
      initial="hidden"
      whileInView="shown"
      viewport={{ once: true, margin: "-60px" }}
      transition={{ staggerChildren: stagger }}
    >
      <span className="sr-only">{words.map((x) => x.w).join(" ")}</span>
      {words.map((x, i) => [
        i > 0 ? " " : null,
        <span key={i} aria-hidden className="inline-block overflow-hidden pb-[0.12em] align-bottom">
          <motion.span
            className={`inline-block ${x.bold ? "font-bold" : ""}`}
            variants={{ hidden: { y: "110%" }, shown: { y: "0%" } }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          >
            {x.w}
          </motion.span>
        </span>,
      ])}
    </motion.p>
  );
}
