"use client";

import { animate, motion, useInView, useMotionValue, useSpring } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { sound } from "@/lib/sound";

/** Element that leans toward the cursor. */
export function Magnetic({ children, strength = 0.3 }: { children: ReactNode; strength?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const x = useSpring(useMotionValue(0), { stiffness: 220, damping: 15 });
  const y = useSpring(useMotionValue(0), { stiffness: 220, damping: 15 });
  return (
    <motion.span
      ref={ref}
      className="inline-block"
      style={{ x, y }}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse") return;
        const r = ref.current!.getBoundingClientRect();
        x.set((e.clientX - (r.left + r.width / 2)) * strength);
        y.set((e.clientY - (r.top + r.height / 2)) * strength);
      }}
      onPointerEnter={() => sound.tick()}
      onPointerLeave={() => {
        x.set(0);
        y.set(0);
      }}
    >
      {children}
    </motion.span>
  );
}

/** Counts up to a number when scrolled into view; non-numeric values render as-is. */
export function CountUp({ value, decimals }: { value: string; decimals?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const m = value.match(/^([+]?)(\d+(?:\.\d+)?)(.*)$/);
  const [shown, setShown] = useState(m ? `${m[1]}0${m[3]}` : value);
  useEffect(() => {
    if (!m || !inView) return;
    const target = parseFloat(m[2]);
    const dp = decimals ?? (m[2].includes(".") ? m[2].split(".")[1].length : 0);
    const ctrl = animate(0, target, {
      duration: 1.4,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setShown(`${m[1]}${v.toFixed(dp)}${m[3]}`),
    });
    return () => ctrl.stop();
  }, [inView]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <span ref={ref} className="tabular">
      {shown}
    </span>
  );
}

/** Infinite sponsor-style marquee. */
export function Marquee({ items }: { items: string[] }) {
  const row = (
    <div className="flex shrink-0 items-center gap-10 pr-10" aria-hidden>
      {items.map((t) => (
        <span key={t} className="flex items-center gap-10 whitespace-nowrap text-2xl font-black uppercase italic tracking-tight text-paper md:text-3xl">
          {t}
          <span className="h-2 w-2 rotate-45 bg-rosso" />
        </span>
      ))}
    </div>
  );
  return (
    <div className="carbon relative overflow-hidden border-y-4 border-rosso py-5">
      <span className="sr-only">Technologies: {items.join(", ")}</span>
      <div className="marquee flex w-max">
        {row}
        {row}
      </div>
    </div>
  );
}
