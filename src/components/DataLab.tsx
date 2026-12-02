"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatLap, generateLap, type Sample } from "@/lib/telemetry";
import { Reveal, SectionHeader } from "./ui";

const W = 1000;
const SECTOR_COLORS = ["var(--sector-purple)", "var(--sector-green)", "var(--sector-yellow)"];

function idxAtTime(samples: Sample[], t: number) {
  let lo = 0,
    hi = samples.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].t < t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function Channel({
  label,
  unit,
  value,
  path,
  color,
  height,
  cursorX,
  fill,
}: {
  label: string;
  unit: string;
  value: string;
  path: string;
  color: string;
  height: number;
  cursorX: number;
  fill?: boolean;
}) {
  return (
    <div className="border-t border-line-carbon">
      <div className="flex items-baseline justify-between px-1 pt-2 font-mono text-[11px] uppercase tracking-[0.16em] text-on-carbon-muted">
        <span>{label}</span>
        <span className="tabular text-paper">
          {value}
          <span className="ml-1 text-on-carbon-muted">{unit}</span>
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${height}`} preserveAspectRatio="none" className="block h-auto w-full" style={{ height }}>
        {fill && <path d={`${path} L ${W} ${height} L 0 ${height} Z`} fill={color} opacity={0.18} />}
        <path d={path} fill="none" stroke={color} strokeWidth={1.6} vectorEffect="non-scaling-stroke" />
        <line x1={cursorX} x2={cursorX} y1={0} y2={height} stroke="var(--paper)" strokeOpacity={0.6} vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}

export function DataLab() {
  const lap = useMemo(() => generateLap(), []);
  const { samples, bounds } = lap;
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [inView, setInView] = useState(false);
  const [scrubbing, setScrubbing] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!playing || !inView || scrubbing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setT((prev) => (prev + dt) % lap.lapTime);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, inView, scrubbing, lap.lapTime]);

  const i = idxAtTime(samples, t);
  const cur = samples[i];
  const xOf = (d: number) => (d / lap.length) * W;
  const cursorX = xOf(cur.d);

  // Track map projection
  const pad = 40;
  const spanX = bounds.maxX - bounds.minX;
  const spanY = bounds.maxY - bounds.minY;
  const mapW = 600;
  const mapH = Math.round((spanY / spanX) * (mapW - pad * 2)) + pad * 2;
  const px = useCallback((x: number) => pad + ((x - bounds.minX) / spanX) * (mapW - pad * 2), [bounds.minX, spanX]);
  const py = useCallback(
    (y: number) => mapH - pad - ((y - bounds.minY) / spanY) * (mapH - pad * 2),
    [bounds.minY, spanY, mapH]
  );

  const sectorPaths = useMemo(() => {
    const [b1, b2] = lap.sectorBounds;
    const groups: Sample[][] = [[], [], []];
    samples.forEach((s) => groups[s.d < b1 ? 0 : s.d < b2 ? 1 : 2].push(s));
    groups[1].unshift(groups[0][groups[0].length - 1]);
    groups[2].unshift(groups[1][groups[1].length - 1]);
    groups[2].push(samples[0]);
    return groups.map((g) => g.map((s, k) => `${k ? "L" : "M"}${px(s.x).toFixed(1)},${py(s.y).toFixed(1)}`).join(" "));
  }, [samples, lap.sectorBounds, px, py]);

  const chans = useMemo(() => {
    const line = (h: number, val: (s: Sample) => number, max: number, step = false) =>
      samples
        .map((s, k) => {
          const x = xOf(s.d).toFixed(1);
          const y = (h - 4 - (val(s) / max) * (h - 8)).toFixed(1);
          if (!step || k === 0) return `${k ? "L" : "M"}${x},${y}`;
          const prevY = (h - 4 - (val(samples[k - 1]) / max) * (h - 8)).toFixed(1);
          return `L${x},${prevY} L${x},${y}`;
        })
        .join(" ");
    return {
      speed: line(110, (s) => s.speed, 340),
      throttle: line(48, (s) => s.throttle, 100),
      brake: line(48, (s) => s.brake, 100),
      gear: line(48, (s) => s.gear, 8, true),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [samples]);

  const scrub = (clientX: number, rect: DOMRect) => {
    const f = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const s = samples[Math.min(samples.length - 1, Math.round(f * (samples.length - 1)))];
    setT(s.t);
  };

  const sectorOf = cur.d < lap.sectorBounds[0] ? 0 : cur.d < lap.sectorBounds[1] ? 1 : 2;

  return (
    <section id="data-lab" className="carbon py-24 md:py-32">
      <div className="mx-auto max-w-7xl px-4 md:px-8" ref={ref}>
        <SectionHeader
          onCarbon
          sector="S1"
          index="02"
          kicker="Data Lab"
          title="Every lap is a dataset."
          intro="A fictional circuit, simulated from first principles in your browser: corner radius → grip-limited speed → acceleration and braking passes → speed, throttle, brake and gear. Hover or drag the traces to scrub the lap."
        />

        <Reveal>
          <div className="grid gap-6 lg:grid-cols-[1fr_1.35fr]">
            {/* Track map */}
            <div className="rounded-xl border border-line-carbon bg-carbon-2/60 p-4">
              <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.16em] text-on-carbon-muted">
                <span>Circuito 13 · {(lap.length / 1000).toFixed(3)} km</span>
                <span className="flex gap-3">
                  {["S1", "S2", "S3"].map((s, k) => (
                    <span key={s} className="flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full" style={{ background: SECTOR_COLORS[k] }} />
                      {s}
                    </span>
                  ))}
                </span>
              </div>
              <svg viewBox={`0 0 ${mapW} ${mapH}`} className="mt-2 h-auto w-full" role="img" aria-label="Track map of the simulated circuit">
                <path d={sectorPaths.join(" ")} fill="none" stroke="var(--carbon-3)" strokeWidth={16} strokeLinejoin="round" strokeLinecap="round" />
                {sectorPaths.map((d, k) => (
                  <path key={k} d={d} fill="none" stroke={SECTOR_COLORS[k]} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />
                ))}
                {lap.corners.map((c) => (
                  <g key={c.name} className="font-mono" fontSize={13}>
                    <text x={px(c.x) + 12} y={py(c.y) - 10} fill="var(--on-carbon-muted)">
                      {c.name}
                    </text>
                  </g>
                ))}
                {/* start/finish */}
                <line x1={px(samples[0].x)} y1={py(samples[0].y) - 14} x2={px(samples[0].x)} y2={py(samples[0].y) + 14} stroke="var(--paper)" strokeWidth={3} />
                {/* car */}
                <circle cx={px(cur.x)} cy={py(cur.y)} r={14} fill="var(--rosso)" opacity={0.25} />
                <circle cx={px(cur.x)} cy={py(cur.y)} r={7} fill="var(--rosso)" stroke="var(--paper)" strokeWidth={2} />
              </svg>

              {/* HUD */}
              <div className="mt-3 grid grid-cols-4 gap-2 font-mono">
                {[
                  ["Speed", cur.speed.toFixed(0), "km/h"],
                  ["Gear", String(cur.gear), ""],
                  ["Lap", formatLap(cur.t), ""],
                  ["Sector", `S${sectorOf + 1}`, ""],
                ].map(([k, v, u]) => (
                  <div key={k} className="rounded-md bg-carbon px-2 py-2">
                    <div className="text-[10px] uppercase tracking-[0.16em] text-on-carbon-muted">{k}</div>
                    <div className="tabular text-lg font-bold text-paper">
                      {v}
                      <span className="ml-0.5 text-[10px] text-on-carbon-muted">{u}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Traces */}
            <div className="rounded-xl border border-line-carbon bg-carbon-2/60 p-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-on-carbon-muted">
                  Telemetry · 5 m resolution · {samples.length} samples
                </span>
                <button
                  onClick={() => setPlaying((p) => !p)}
                  className="rounded-md border border-line-carbon px-3 py-1 font-mono text-xs uppercase tracking-wider text-paper transition hover:border-rosso hover:text-rosso"
                >
                  {playing ? "❚❚ Pause" : "▶ Play"}
                </button>
              </div>
              <div
                className="mt-2 cursor-crosshair touch-none select-none"
                onPointerMove={(e) => {
                  scrub(e.clientX, e.currentTarget.getBoundingClientRect());
                }}
                onPointerEnter={() => setScrubbing(true)}
                onPointerLeave={() => setScrubbing(false)}
                onPointerDown={(e) => {
                  setScrubbing(true);
                  scrub(e.clientX, e.currentTarget.getBoundingClientRect());
                }}
              >
                <Channel label="Speed" unit="km/h" value={cur.speed.toFixed(0)} path={chans.speed} color="var(--paper)" height={110} cursorX={cursorX} fill />
                <Channel label="Throttle" unit="%" value={String(cur.throttle)} path={chans.throttle} color="var(--ch-throttle)" height={48} cursorX={cursorX} fill />
                <Channel label="Brake" unit="%" value={String(cur.brake)} path={chans.brake} color="var(--ch-brake)" height={48} cursorX={cursorX} fill />
                <Channel label="Gear" unit="" value={String(cur.gear)} path={chans.gear} color="var(--sector-yellow)" height={48} cursorX={cursorX} />
                <div className="flex justify-between border-t border-line-carbon pt-2 font-mono text-[10px] text-on-carbon-muted">
                  <span>0 m</span>
                  <span>distance →</span>
                  <span>{lap.length} m</span>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 font-mono sm:grid-cols-4">
                {[
                  ["Lap time", formatLap(lap.lapTime)],
                  ["Top speed", `${lap.topSpeed.toFixed(0)} km/h`],
                  ["Slowest", `${Math.min(...lap.corners.map((c) => c.minSpeed)).toFixed(0)} km/h`],
                  ["Sectors", lap.sectors.map((s) => s.toFixed(1)).join(" / ")],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-md border border-line-carbon px-3 py-2">
                    <div className="text-[10px] uppercase tracking-[0.16em] text-on-carbon-muted">{k}</div>
                    <div className="tabular text-sm font-bold text-paper">{v}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Reveal>

        <Reveal delay={0.1}>
          <p className="mt-8 max-w-3xl font-mono text-xs leading-relaxed text-on-carbon-muted">
            ↳ The same thinking powers my Motorsport Telemetry Intelligence Platform — deterministic
            grids, state machines and section-by-section delta attribution, at 47 million data points
            per race. This demo is simulated and contains no real team or driver data.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
