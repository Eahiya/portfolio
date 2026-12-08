"use client";

import { animate, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { profile } from "@/data/profile";
import { intro } from "@/lib/hooks";
import { useLoader } from "@/lib/loader";
import { formatLap, generateLap } from "@/lib/telemetry";

const STATUS = ["Out lap", "Pushing", "Sector 3", "Crossing the line"];
const SECTOR_COLORS = ["var(--sector-purple)", "var(--sector-green)", "var(--sector-yellow)"];
const POINTS = 420; // the trace, downsampled
const V_TOP = 340; // km/h at the top of the chart

type Dims = { w: number; h: number };

/**
 * Loader drawn as telemetry: the speed trace of a simulated lap of Circuito 13
 * plots across a black screen as the page, fonts and film load, with sector times
 * ticking in as it passes each split. When it crosses the line the screen tears
 * open along the trace, top half up and bottom half down, onto the film.
 */
export function TracePreloader() {
  const { phase, shown, skip, finish } = useLoader();
  const [dims, setDims] = useState<Dims | null>(null);
  const lap = useMemo(() => generateLap(), []);
  const top = useRef<SVGGElement>(null);
  const bottom = useRef<SVGGElement>(null);
  const chart = useRef<SVGGElement>(null);
  const trace = useRef<SVGGElement>(null);
  const ui = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  useEffect(() => {
    const set = () => !started.current && setDims({ w: window.innerWidth, h: window.innerHeight });
    set();
    window.addEventListener("resize", set);
    return () => window.removeEventListener("resize", set);
  }, []);

  // The chart, in screen pixels.
  const geo = useMemo(() => {
    if (!dims) return null;
    const { w, h } = dims;
    const x0 = w * 0.06;
    const x1 = w * 0.94;
    const yLo = h * 0.7; // 0 km/h
    const yHi = h * 0.3; // V_TOP
    const xs = (d: number) => x0 + (d / lap.length) * (x1 - x0);
    const ys = (v: number) => yLo - (v / V_TOP) * (yLo - yHi);
    const step = Math.max(1, Math.floor(lap.samples.length / POINTS));
    const pts = lap.samples.filter((_, i) => i % step === 0 || i === lap.samples.length - 1);
    const xy = pts.map((s) => [xs(s.d), ys(s.speed)] as const);
    const line = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
    // The two halves of the screen, split along the trace (carried flat to each edge).
    const seam = `L0 ${xy[0][1].toFixed(1)}${line.replace(/^M/, "L")}L${w} ${xy[xy.length - 1][1].toFixed(1)}`;
    const upper = `M0 0${seam}L${w} 0Z`;
    const lower = `M0 ${h}${seam}L${w} ${h}Z`;
    return { w, h, x0, x1, yLo, yHi, xs, ys, pts, xy, line, upper, lower };
  }, [dims, lap]);

  // Exit: the trace flashes, then the screen tears open along it.
  useEffect(() => {
    if (phase !== "exit" || started.current) return;
    started.current = true;
    const stops: { stop: () => void }[] = [];
    if (ui.current) stops.push(animate(ui.current, { opacity: 0 }, { duration: 0.3 }));
    if (!geo) {
      intro.done();
      finish();
      return;
    }
    if (chart.current) stops.push(animate(chart.current, { opacity: 0 }, { duration: 0.3 }));
    if (trace.current) stops.push(animate(trace.current, { opacity: [1, 1, 0] }, { duration: 0.6, times: [0, 0.5, 1] }));
    const ease = [0.7, 0, 0.2, 1] as const;
    if (top.current) stops.push(animate(top.current, { y: -geo.h }, { delay: 0.3, duration: 1, ease }));
    if (bottom.current)
      stops.push(
        animate(bottom.current, { y: geo.h }, { delay: 0.3, duration: 1, ease, onComplete: finish })
      );
    const t = setTimeout(() => intro.done(), 650);
    return () => {
      clearTimeout(t);
      stops.forEach((s) => s.stop());
    };
  }, [phase, geo, finish]);

  if (phase === "gone") return null;

  const p = Math.min(1, shown / 100);
  const n = Math.floor(shown);
  const status = STATUS[Math.min(STATUS.length - 1, Math.floor(shown / 34))];

  // Where the pen is.
  const head = geo ? geo.pts[Math.min(geo.pts.length - 1, Math.floor(p * (geo.pts.length - 1)))] : null;
  const headXY = geo && head ? ([geo.xs(head.d), geo.ys(head.speed)] as const) : null;
  const dHead = p * lap.length;
  const bounds = [0, ...lap.sectorBounds, lap.length];
  const elapsed = p * lap.lapTime;

  return (
    <div
      className="preloader fixed inset-0 z-[100]"
      role="dialog"
      aria-modal="true"
      aria-label="Loading"
      style={{ pointerEvents: phase === "exit" ? "none" : "auto" }}
    >
      {!geo ? (
        <div className="absolute inset-0 bg-carbon" />
      ) : (
        <svg className="absolute inset-0 h-full w-full" aria-hidden>
          <g ref={top}>
            <path d={geo.upper} fill="var(--carbon)" stroke="var(--carbon)" strokeWidth={2} />
          </g>
          <g ref={bottom}>
            <path d={geo.lower} fill="var(--carbon)" stroke="var(--carbon)" strokeWidth={2} />
          </g>

          {/* grid, speed scale and sector splits */}
          <g ref={chart} className="font-mono" fontSize={10} letterSpacing="0.16em">
            {[0, 100, 200, 300].map((v) => (
              <g key={v}>
                <line x1={geo.x0} x2={geo.x1} y1={geo.ys(v)} y2={geo.ys(v)} stroke="rgba(245,243,239,0.07)" />
                <text x={geo.x0 - 10} y={geo.ys(v) + 3} textAnchor="end" fill="rgba(245,243,239,0.35)">
                  {v}
                </text>
              </g>
            ))}
            {bounds.slice(0, 3).map((d, k) => (
              <g key={k}>
                {k > 0 && (
                  <line
                    x1={geo.xs(d)}
                    x2={geo.xs(d)}
                    y1={geo.yHi - 30}
                    y2={geo.yLo + 10}
                    stroke="rgba(245,243,239,0.18)"
                    strokeDasharray="3 5"
                  />
                )}
                <text x={geo.xs(d) + 8} y={geo.yHi - 20} fill={dHead >= d ? SECTOR_COLORS[k] : "rgba(245,243,239,0.35)"}>
                  S{k + 1}
                </text>
              </g>
            ))}
            <line x1={geo.x1} x2={geo.x1} y1={geo.yHi - 30} y2={geo.yLo + 10} stroke="var(--rosso)" strokeWidth={2} />
            <text x={geo.x1 - 8} y={geo.yLo + 26} textAnchor="end" fill="rgba(245,243,239,0.35)">
              KM/H · DISTANCE
            </text>
          </g>

          {/* the trace */}
          <g ref={trace}>
            <path
              d={geo.line}
              pathLength={1}
              fill="none"
              stroke="var(--paper)"
              strokeWidth={1.75}
              strokeLinejoin="round"
              strokeDasharray="1 1"
              strokeDashoffset={1 - p}
            />
            {headXY && phase === "load" && (
              <g transform={`translate(${headXY[0]} ${headXY[1]})`}>
                <circle r={9} fill="var(--rosso)" opacity={0.25} />
                <circle r={3.5} fill="var(--rosso)" />
                <text
                  x={p > 0.75 ? -12 : 12}
                  y={-12}
                  textAnchor={p > 0.75 ? "end" : "start"}
                  className="font-mono" fontSize={11} letterSpacing="0.12em" fill="var(--paper)">
                  {Math.round(head!.speed)} KM/H · G{head!.gear}
                </text>
              </g>
            )}
          </g>
        </svg>
      )}

      <motion.div
        ref={ui}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.4 }}
        className="pointer-events-none absolute inset-0 flex flex-col justify-between px-5 pb-6 pt-5 text-paper md:px-10 md:pb-10 md:pt-8"
      >
        <div className="flex items-start justify-between">
          <p className="label text-on-carbon-muted">
            {profile.name} · #{profile.number} · Circuito 13
          </p>
          {phase === "load" && (
            <button onClick={skip} className="label pointer-events-auto py-2 text-on-carbon-muted hover:text-paper">
              Skip
            </button>
          )}
        </div>
        <div className="flex items-end justify-between gap-6">
          <div>
            <p className="label text-on-carbon-muted" aria-live="polite">
              {status}
            </p>
            <p className="label mt-1 tabular">
              <span className="text-rosso">{String(n).padStart(3, "0")}</span> / 100
            </p>
          </div>
          <div className="label tabular grid grid-cols-[auto_auto] gap-x-5 gap-y-1 text-right">
            {lap.sectors.map((s, k) => (
              <span key={k} className="contents">
                <span className="text-on-carbon-muted">S{k + 1}</span>
                <span style={{ color: dHead >= bounds[k + 1] - 1 ? SECTOR_COLORS[k] : "rgba(245,243,239,0.3)" }}>
                  {dHead >= bounds[k + 1] - 1 ? s.toFixed(3) : "--.---"}
                </span>
              </span>
            ))}
            <span className="text-on-carbon-muted">Lap</span>
            <span className="text-paper">{formatLap(elapsed)}</span>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
