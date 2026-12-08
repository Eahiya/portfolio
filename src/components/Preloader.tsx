"use client";

import { animate, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState, type SVGProps } from "react";
import { profile } from "@/data/profile";
import { film, intro } from "@/lib/hooks";

type Phase = "load" | "exit" | "gone";

const FILM_TIMEOUT = 4000; // stop waiting for the film after this (blocked, slow, etc.)
const MIN_TIME = 1500; // first visit: the fill never finishes faster than this
const MIN_TIME_REPEAT = 600; // later page loads in the same session
const SEEN_KEY = "ea13:loaded";

const STATUS = ["Warming the tyres", "Loading the film", "Checking telemetry", "Grid ready"];

/** Where the "13" sits on screen, from the font's real ink metrics. */
type Layout = {
  size: number; // font size, px
  x: number; // text start x
  y: number; // baseline y
  top: number; // ink top / height, for the bottom-up fill
  h: number;
  px: number; // zoom point: the middle of the widest stroke, so the hole is what fills the screen
  py: number;
  zoom: number; // scale at which that stroke covers the whole screen
};

function measure(family: string): Layout | null {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const c = document.createElement("canvas");
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  const font = (s: number) => `700 ${s}px ${family}`;

  ctx.font = font(100);
  let m = ctx.measureText("13");
  const k = Math.min((vh * 0.6) / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent), (vw * 0.78) / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight));
  const size = Math.round(100 * k);
  ctx.font = font(size);
  m = ctx.measureText("13");
  const L = m.actualBoundingBoxLeft;
  const R = m.actualBoundingBoxRight;
  const A = m.actualBoundingBoxAscent;
  const D = m.actualBoundingBoxDescent;
  const w = Math.ceil(L + R) + 4;
  const h = Math.ceil(A + D) + 4;
  const x = vw / 2 - (R - L) / 2;
  const y = vh / 2 + (A - D) / 2;

  // Draw the ink and find the widest solid run across the middle rows.
  c.width = w;
  c.height = h;
  ctx.font = font(size);
  ctx.fillStyle = "#000";
  ctx.fillText("13", L + 2, A + 2);
  const data = ctx.getImageData(0, 0, w, h).data;
  let best = { len: 0, cx: w / 2, cy: h / 2 };
  for (let row = Math.floor(h * 0.3); row < h * 0.7; row += 4) {
    let start = -1;
    for (let col = 0; col <= w; col++) {
      const on = col < w && data[(row * w + col) * 4 + 3] > 200;
      if (on && start < 0) start = col;
      if (!on && start >= 0) {
        if (col - start > best.len) best = { len: col - start, cx: (start + col) / 2, cy: row };
        start = -1;
      }
    }
  }
  if (best.len < 4) return null;
  const px = x - L - 2 + best.cx;
  const py = y - A - 2 + best.cy;
  const zoom = Math.min(400, (2.4 * Math.hypot(vw, vh)) / best.len);
  return { size, x, y, top: y - A, h: A + D, px, py, zoom };
}

/**
 * Loader shown on page load: a black screen with the race number, "13", that fills
 * with red from the bottom as the page, fonts and opening film load. At 100% the
 * number empties into a window onto the film already playing behind it, and the
 * camera flies through it into the site. No click needed; sound is on the film's
 * own toggle.
 */
export function Preloader() {
  const [phase, setPhase] = useState<Phase>("load");
  const [shown, setShown] = useState(0);
  const [layout, setLayout] = useState<Layout | null>(null);
  const textRef = useRef<SVGTextElement>(null);
  const maskG = useRef<SVGGElement>(null);
  const artG = useRef<SVGGElement>(null);
  const inner = useRef<SVGGElement>(null);
  const bg = useRef<SVGRectElement>(null);
  const ui = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  // Plays on every load; skipped only for reduced motion.
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      intro.done();
      const t = setTimeout(() => setPhase("gone"), 0);
      return () => clearTimeout(t);
    }
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, []);

  // Lay the number out once the headline font is in, and again on resize.
  useEffect(() => {
    let alive = true;
    const run = () => {
      if (!alive || started.current || !textRef.current) return;
      setLayout(measure(getComputedStyle(textRef.current).fontFamily));
    };
    document.fonts?.ready.then(run);
    window.addEventListener("resize", run);
    return () => {
      alive = false;
      window.removeEventListener("resize", run);
    };
  }, []);

  // Progress: 30 page load, 25 fonts, 45 the film playing (or giving up on it).
  useEffect(() => {
    if (phase !== "load") return;
    let seen = false;
    try {
      seen = sessionStorage.getItem(SEEN_KEY) === "1";
      sessionStorage.setItem(SEEN_KEY, "1");
    } catch {}
    const minTime = seen ? MIN_TIME_REPEAT : MIN_TIME;
    const t0 = performance.now();
    let page = document.readyState === "complete" ? 1 : 0;
    let fonts = 0;
    let filmP = film.isPlaying() ? 1 : 0;
    const onLoad = () => (page = 1);
    window.addEventListener("load", onLoad);
    document.fonts?.ready.then(() => (fonts = 1));
    const unsub = film.subscribe(() => (filmP = 1));

    let v = 0;
    let raf = 0;
    const tick = (t: number) => {
      const el = t - t0;
      const filmPart = filmP || Math.min(1, el / FILM_TIMEOUT) * 0.98;
      const real = 30 * page + 25 * fonts + 45 * (el >= FILM_TIMEOUT ? 1 : filmPart);
      const cap = Math.min(100, (el / minTime) * 100);
      const target = Math.min(real, cap);
      v += Math.max(0, target - v) * 0.14;
      if (target >= 100 && v > 99.4) v = 100;
      setShown(v);
      if (v >= 100) {
        setPhase("exit");
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("load", onLoad);
      unsub();
    };
  }, [phase]);

  const skip = useCallback(() => setPhase("exit"), []);

  // Exit: the number empties into a window onto the film, then we fly through it.
  useEffect(() => {
    if (phase !== "exit" || started.current) return;
    started.current = true;
    document.documentElement.style.overflow = "";
    const stops: { stop: () => void }[] = [];
    const finish = () => setPhase("gone");
    let told = false;
    const tell = () => {
      if (!told) intro.done();
      told = true;
    };

    if (ui.current) stops.push(animate(ui.current, { opacity: 0 }, { duration: 0.3 }));

    if (!layout) {
      // No measurements (font failed): just fade.
      tell();
      if (bg.current) stops.push(animate(bg.current, { opacity: 0 }, { duration: 0.5, onComplete: finish }));
      return () => stops.forEach((s) => s.stop());
    }

    const { px, py, zoom } = layout;
    const setScale = (s: number) => {
      const tr = `translate(${px} ${py}) scale(${s}) translate(${-px} ${-py})`;
      maskG.current?.setAttribute("transform", tr);
      artG.current?.setAttribute("transform", tr);
    };
    if (inner.current) stops.push(animate(inner.current, { opacity: 0 }, { duration: 0.4, delay: 0.15, ease: "easeOut" }));
    stops.push(
      animate(0, 1, {
        delay: 0.5,
        duration: 1.05,
        ease: [0.7, 0, 0.2, 1],
        onUpdate: (t) => {
          setScale(Math.exp(Math.log(zoom) * t));
          if (t > 0.35) tell();
          if (bg.current) bg.current.style.opacity = String(t < 0.85 ? 1 : 1 - (t - 0.85) / 0.15);
        },
        onComplete: () => {
          tell();
          finish();
        },
      })
    );
    return () => stops.forEach((s) => s.stop());
  }, [phase, layout]);

  if (phase === "gone") return null;
  const n = Math.floor(shown);
  const status = STATUS[Math.min(STATUS.length - 1, Math.floor(shown / 34))];
  const fillH = layout ? (layout.h * shown) / 100 : 0;
  const text = (props: SVGProps<SVGTextElement>) => (
    <text x={layout?.x ?? 0} y={layout?.y ?? 0} fontSize={layout?.size ?? 100} className="headline" {...props}>
      13
    </text>
  );

  return (
    <div
      className="preloader fixed inset-0 z-[100]"
      role="dialog"
      aria-modal="true"
      aria-label="Loading"
      style={{ pointerEvents: phase === "exit" ? "none" : "auto" }}
    >
      <svg className="absolute inset-0 h-full w-full" aria-hidden>
        <defs>
          <mask id="pl-hole" maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
            <rect width="100%" height="100%" fill="white" />
            <g ref={maskG}>{layout && text({ fill: "black" })}</g>
          </mask>
          {layout && (
            <clipPath id="pl-fill">
              <rect x="0" width="100%" y={layout.top + layout.h - fillH - 2} height={fillH + 4} />
            </clipPath>
          )}
        </defs>
        <rect ref={bg} width="100%" height="100%" fill="var(--carbon)" mask="url(#pl-hole)" />
        <g ref={artG}>
          <g ref={inner} style={{ opacity: layout ? 1 : 0 }}>
            {text({ ref: textRef, fill: "var(--carbon-2)" })}
            {layout && text({ fill: "var(--rosso)", clipPath: "url(#pl-fill)" })}
            {layout && text({ fill: "none", stroke: "rgba(245,243,239,0.22)", strokeWidth: 1.5 })}
          </g>
        </g>
      </svg>

      <motion.div
        ref={ui}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.4 }}
        className="pointer-events-none absolute inset-0 flex flex-col justify-between px-5 pb-6 pt-5 text-paper md:px-10 md:pb-10 md:pt-8"
      >
        <div className="flex items-start justify-between">
          <p className="label text-on-carbon-muted">{profile.name}</p>
          {phase === "load" && (
            <button onClick={skip} className="label pointer-events-auto py-2 text-on-carbon-muted hover:text-paper">
              Skip
            </button>
          )}
        </div>
        <div className="flex items-end justify-between gap-4">
          <p className="label text-on-carbon-muted" aria-live="polite">
            {status}
          </p>
          <p className="label tabular text-paper">
            <span className="text-rosso">{String(n).padStart(3, "0")}</span> / 100
          </p>
        </div>
      </motion.div>
    </div>
  );
}
