"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { nav } from "@/data/profile";
import { useIntroDone, useSectionInView, useSoundEnabled } from "@/lib/hooks";
import { generateLap } from "@/lib/telemetry";
import { sound } from "@/lib/sound";

const LEDS = 15;
const ledColor = (i: number) => (i < 5 ? "var(--sector-green)" : i < 10 ? "var(--rosso)" : "var(--sector-purple)");
const gearFor = (k: number) => (k < 8 ? 0 : k < 95 ? 1 : k < 135 ? 2 : k < 170 ? 3 : k < 205 ? 4 : k < 240 ? 5 : k < 275 ? 6 : k < 305 ? 7 : 8);

/**
 * Fixed dashboard: scrolling is driving. Scroll speed → km/h, gear, rev lights,
 * engine note and speed lines. Outside the data sections it only shows while you're
 * scrolling (and a moment after), so it doesn't sit over what you're reading. The minimap places the car at the corner that
 * matches the section you're reading.
 */
export function Dashboard() {
  const lap = useMemo(() => generateLap(), []);
  const introDone = useIntroDone();
  const inLap = useSectionInView("hot-lap");
  const in3d = useSectionInView("sculpture", 0.05);
  const onHero = useSectionInView("top", 0.3);
  // Full dashboard in the data sections; a small chip everywhere else (expands on hover).
  const inDataLab = useSectionInView("data-lab", 0.15);
  const inStrategy = useSectionInView("strategy", 0.15);
  const inData = inDataLab || inStrategy;
  const [hover, setHover] = useState(false);
  const full = inData || hover;
  const inGame = inLap || in3d || onHero;
  const soundOn = useSoundEnabled();
  const [open, setOpen] = useState(true);
  const [drs, setDrs] = useState(false);
  const speedRef = useRef(0);
  const [view, setView] = useState({ speed: 0, turn: "GRID", label: "Start", dist: 0, awake: false });
  const linesRef = useRef<HTMLDivElement>(null);

  // minimap geometry
  const map = useMemo(() => {
    const { bounds, samples } = lap;
    const W = 160,
      pad = 8;
    const sx = (W - pad * 2) / (bounds.maxX - bounds.minX);
    const H = Math.round((bounds.maxY - bounds.minY) * sx) + pad * 2;
    const px = (x: number) => pad + (x - bounds.minX) * sx;
    const py = (y: number) => H - pad - (y - bounds.minY) * sx;
    const d = samples.filter((_, i) => i % 3 === 0).map((s, i) => `${i ? "L" : "M"}${px(s.x).toFixed(1)},${py(s.y).toFixed(1)}`).join(" ") + " Z";
    return { W, H, d, px, py };
  }, [lap]);

  useEffect(() => {
    const onDrs = () => setDrs((v) => !v);
    window.addEventListener("drs", onDrs);
    return () => window.removeEventListener("drs", onDrs);
  }, []);

  useEffect(() => {
    let lastY = window.scrollY;
    let lastT = performance.now();
    let vSmooth = 0; // scroll speed, smoothed: wheels and trackpads report in jerky steps
    let raf = 0;
    let frame = 0;
    let lastMove = -1e9; // when the car last moved: the gauge stays up a moment after you stop
    const corners = [...lap.corners].sort((a, b) => a.d - b.d);

    const loop = (t: number) => {
      const y = window.scrollY;
      const dt = Math.max(1, t - lastT);
      const v = (Math.abs(y - lastY) / dt) * 1000; // px/s
      lastY = y;
      lastT = t;
      vSmooth += (v - vSmooth) * (1 - Math.exp(-dt / 140));
      const mult = drs ? 1.25 : 1;
      const target = Math.min(drs ? 360 : 340, (vSmooth / 8) * mult);
      const k = target > speedRef.current ? 0.25 : 0.06;
      speedRef.current += (target - speedRef.current) * k;
      if (speedRef.current < 0.5) speedRef.current = 0;
      const sp = speedRef.current;
      if (sp > 25) lastMove = t;
      const awake = t - lastMove < 1200;

      if (linesRef.current) linesRef.current.style.opacity = String(Math.max(0, Math.min(0.9, (sp - 110) / 200)));

      if (frame++ % 3 === 0) {
        // which section is at the viewport middle → corner on the minimap
        const mid = y + window.innerHeight * 0.5;
        const anchors: { y: number; d: number; turn: string; label: string }[] = [{ y: 0, d: 0, turn: "GRID", label: "Start" }];
        nav.forEach((n, i) => {
          const el = document.getElementById(n.id);
          if (el && corners[i]) anchors.push({ y: el.getBoundingClientRect().top + y, d: corners[i].d, turn: n.turn, label: n.label });
        });
        anchors.push({ y: document.documentElement.scrollHeight, d: lap.length - 5, turn: "FLAG", label: "Finish" });
        let a = anchors[0],
          b = anchors[anchors.length - 1];
        for (let i = 0; i < anchors.length - 1; i++)
          if (mid >= anchors[i].y && mid < anchors[i + 1].y) {
            a = anchors[i];
            b = anchors[i + 1];
            break;
          }
        const f = b.y > a.y ? (mid - a.y) / (b.y - a.y) : 0;
        const dist = a.d + (b.d - a.d) * Math.min(1, Math.max(0, f));
        setView((p) =>
          Math.abs(p.speed - sp) < 0.5 && Math.abs(p.dist - dist) < 1 && p.turn === a.turn && p.awake === awake
            ? p
            : { speed: sp, turn: a.turn, label: a.label, dist, awake }
        );
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
    };
  }, [lap, drs]);

  const idx = Math.min(lap.samples.length - 1, Math.round((view.dist / lap.length) * (lap.samples.length - 1)));
  const car = lap.samples[idx];
  const speed = Math.round(view.speed);
  const lit = Math.round((Math.min(340, view.speed) / 340) * LEDS);

  return (
    <>
      {/* speed lines */}
      <div ref={linesRef} className="speed-lines pointer-events-none fixed inset-0 z-30 opacity-0" aria-hidden />

      <div
        onPointerEnter={() => setHover(true)}
        onPointerLeave={() => setHover(false)}
        onFocus={() => setHover(true)}
        onBlur={() => setHover(false)}
        className={`fixed bottom-4 right-4 z-40 hidden transition-all duration-500 md:block ${
          introDone && !inGame && (view.awake || full) ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-8 opacity-0"
        }`}
      >
        <div className="carbon overflow-hidden rounded-xl border border-line-carbon shadow-2xl">
          {/* rev lights */}
          <div className="flex gap-[3px] bg-carbon px-2.5 pt-2.5" aria-hidden>
            {Array.from({ length: LEDS }).map((_, i) => (
              <span
                key={i}
                className="h-1.5 flex-1 rounded-full transition-colors duration-75"
                style={{ background: i < lit ? ledColor(i) : "var(--carbon-3)", boxShadow: i < lit ? `0 0 6px ${ledColor(i)}` : "none" }}
              />
            ))}
          </div>
          <div className={`flex items-stretch gap-3 ${full ? "px-3 py-2.5" : "px-2.5 py-1.5"}`}>
            <div className={full ? "w-[74px]" : "flex w-[96px] items-baseline gap-1.5"}>
              <div className="font-mono text-[9px] uppercase tracking-[0.2em] text-on-carbon-muted">km/h</div>
              <div className={`font-mono font-bold leading-none text-paper tabular ${full ? "text-3xl" : "order-first text-lg"}`}>
                {String(speed).padStart(3, "0")}
              </div>
              <div className={`mt-1 items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.15em] ${full ? "flex" : "hidden"}`}>
                <span className="text-on-carbon-muted">Gear</span>
                <span className="text-base font-bold leading-none text-paper">{gearFor(view.speed) || "N"}</span>
                {drs && <span className="rounded-sm bg-green px-1 text-[9px] font-bold text-carbon">DRS</span>}
              </div>
            </div>
            {open && full && (
              <svg width={map.W * 0.75} height={map.H * 0.75} viewBox={`0 0 ${map.W} ${map.H}`} className="hidden sm:block" aria-hidden>
                <path d={map.d} fill="none" stroke="var(--carbon-3)" strokeWidth={5} strokeLinejoin="round" />
                <path d={map.d} fill="none" stroke="var(--on-carbon-muted)" strokeWidth={1.2} strokeLinejoin="round" />
                <circle cx={map.px(car.x)} cy={map.py(car.y)} r={4.5} fill="var(--rosso)" stroke="var(--paper)" strokeWidth={1.5} />
              </svg>
            )}
          </div>
          <div
            className={`items-center justify-between gap-3 border-t border-line-carbon px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.18em] ${
              full ? "flex" : "hidden"
            }`}
          >
            <span className="text-rosso">{view.turn}</span>
            <span className="truncate text-on-carbon-muted">{view.label}</span>
            <span className="flex gap-2">
              <button
                onClick={() => sound.setEnabled(!soundOn)}
                className="text-on-carbon-muted hover:text-paper"
                aria-label={soundOn ? "Mute sound" : "Turn sound on"}
                title={soundOn ? "Mute" : "Sound on"}
              >
                {soundOn ? "🔊" : "🔇"}
              </button>
              <button onClick={() => setOpen((o) => !o)} className="hidden text-on-carbon-muted hover:text-paper sm:inline" aria-label="Toggle minimap">
                {open ? "–" : "+"}
              </button>
            </span>
          </div>
        </div>
      </div>
    </>
  );
}
