"use client";

import { animate, motion, useMotionValue, useScroll, useTransform, type MotionValue } from "motion/react";
import { useEffect, useRef } from "react";
import { useReducedMotion } from "@/lib/hooks";

// The site's one transition: a staircase of slanted bands that sweeps across the
// whole screen and off again. Used between chapters (driven by scroll, so it runs
// backwards when you scroll up) and for the reveal after the preloader (on a timer).
//
// `t` runs 0 -> 1 while the bands cover the screen (entering from the right) and
// 1 -> 2 while they uncover it (leaving to the left). Each band has its own delay,
// so the edges step like a staircase instead of moving as one sheet.

export type WipeTone = "paper" | "carbon";

const BANDS = [
  { top: -4, h: 21, d: 0.16 },
  { top: 15, h: 15, d: 0.05 },
  { top: 28, h: 23, d: 0.12 },
  { top: 49, h: 14, d: 0 },
  { top: 61, h: 21, d: 0.09 },
  { top: 80, h: 25, d: 0.03 },
];
// Thin strips that run a little ahead of the bands: a red slice and ink/paper rules.
const ACCENTS = [
  { top: 12.5, h: 2.4, d: 0, red: true },
  { top: 45.5, h: 5, d: -0.04, red: true },
  { top: 27.2, h: 0.7, d: 0.02, red: false },
  { top: 78.4, h: 1.1, d: -0.03, red: false },
];

const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** Horizontal position (vw) of a band with delay `d` and travel time `span`, at wipe time `t`.
 * Bands arrive late in the cover half and leave early in the uncover half, so the screen
 * is fully covered only for a moment. */
function bandX(t: number, d: number, span: number) {
  if (t <= 1) return 135 * (1 - ease(clamp01((t - (1 - span - 0.16) - d) / span)));
  return -175 * ease(clamp01((t - 1 - d * 0.6) / (span * 0.8)));
}

function Band({ t, top, h, d, span, className }: { t: MotionValue<number>; top: number; h: number; d: number; span: number; className: string }) {
  const x = useTransform(t, (v) => `${bandX(v, d, span)}vw`);
  return (
    <motion.div
      className={`absolute -left-[30vw] w-[160vw] ${className}`}
      style={{ top: `${top}%`, height: `${h}%`, x, skewX: -24 }}
    />
  );
}

/** The bands themselves, filling their (fixed) parent. */
export function WipeBars({ t, tone }: { t: MotionValue<number>; tone: WipeTone }) {
  const visibility = useTransform(t, (v) => (v <= 0.001 || v >= 1.999 ? "hidden" : "visible"));
  const base = tone === "carbon" ? "carbon" : "bg-paper";
  const rule = tone === "carbon" ? "bg-paper" : "bg-carbon";
  return (
    <motion.div aria-hidden className="pointer-events-none fixed inset-0 z-[45] overflow-hidden" style={{ visibility }}>
      {BANDS.map((b, i) => (
        <Band key={i} t={t} top={b.top} h={b.h} d={b.d} span={0.55} className={base} />
      ))}
      {ACCENTS.map((a, i) => (
        <Band key={`a${i}`} t={t} top={a.top} h={a.h} d={a.d} span={0.45} className={a.red ? "bg-rosso" : rule} />
      ))}
    </motion.div>
  );
}

// How far (in viewport heights) the boundary travels while the bands cover, then uncover.
const COVER = 0.6;
const UNCOVER = 0.6;

/**
 * A chapter break. Put it between two sections: as their boundary rises from 60% of
 * the screen to the top, the bands cover the screen; as it carries on past the top,
 * they leave and the next chapter is there. Takes no space in the layout.
 */
export function ChapterWipe({ tone }: { tone: WipeTone }) {
  const marker = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const t = useMotionValue(0);
  const { scrollY } = useScroll();

  useEffect(() => {
    if (reduced) return;
    const update = () => {
      const el = marker.current;
      if (!el) return;
      const r = el.getBoundingClientRect().top / window.innerHeight;
      t.set(r > 0 ? clamp01((COVER - r) / COVER) : 1 + clamp01(-r / UNCOVER));
    };
    update();
    const off = scrollY.on("change", update);
    window.addEventListener("resize", update);
    return () => {
      off();
      window.removeEventListener("resize", update);
    };
  }, [reduced, scrollY, t]);

  return (
    <div ref={marker} aria-hidden className="relative h-0">
      {!reduced && <WipeBars t={t} tone={tone} />}
    </div>
  );
}

/** The reveal after the preloader: bands that start over the whole screen and leave. */
export function IntroWipe({ tone, onDone }: { tone: WipeTone; onDone?: () => void }) {
  const t = useMotionValue(1);
  useEffect(() => {
    const c = animate(t, 2, { duration: 1.35, ease: "linear", onComplete: onDone });
    return () => c.stop();
  }, [t, onDone]);
  return <WipeBars t={t} tone={tone} />;
}
