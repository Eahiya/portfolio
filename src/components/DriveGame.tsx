"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ACC, BRK, STEP, V_MAX, formatLap, gearFor, generateLap, type Sample } from "@/lib/telemetry";
import { sound } from "@/lib/sound";
import { Reveal, SectionHeader } from "./ui";

type Phase = "idle" | "countdown" | "running" | "done";
const BEST = "eahiya-best-lap";
const GRIP_MARGIN = 1.05; // you can carry 5% more than the ghost's line before losing it
const SECTOR_COLORS = ["#8b3fd9", "#14a44d", "#e8b100"];
type Race = ReturnType<typeof import("@/lib/race3d")["createRace"]>;

function idxAtTime(samples: Sample[], t: number) {
  let lo = 0,
    hi = samples.length - 1;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (samples[m].t < t) lo = m + 1;
    else hi = m;
  }
  return lo;
}

export function DriveGame() {
  const lap = useMemo(() => generateLap(), []);
  const { samples } = lap;
  const N = samples.length;

  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const traceRef = useRef<HTMLCanvasElement>(null);
  const keys = useRef({ gas: false, brake: false });
  const st = useRef({ s: 0, v: 0, t: 0, incidents: 0, flash: 0, trace: [] as { s: number; v: number }[], armed: false });
  const phaseRef = useRef<Phase>("idle");
  const view3dRef = useRef<HTMLCanvasElement>(null);
  const race = useRef<Race | null>(null);
  const lightsRef = useRef(0);
  const visibleRef = useRef(false);
  const [ready3d, setReady3d] = useState(false);
  const [cam, setCam] = useState<"chase" | "onboard">("chase");

  const [phase, setPhaseState] = useState<Phase>("idle");
  const [lights, setLights] = useState(0);
  const [hud, setHud] = useState({ speed: 0, gear: 1, t: 0, delta: 0, brakeWarn: false, flash: false, incidents: 0, progress: 0 });
  const [best, setBest] = useState<number | null>(null);
  const [result, setResult] = useState<{ time: number; delta: number; incidents: number; pb: boolean } | null>(null);

  const setPhase = useCallback((p: Phase) => {
    phaseRef.current = p;
    setPhaseState(p);
  }, []);

  useEffect(() => {
    const r = requestAnimationFrame(() => {
      try {
        const b = localStorage.getItem(BEST);
        if (b) setBest(+b);
      } catch {}
    });
    return () => cancelAnimationFrame(r);
  }, []);

  // ---- geometry for drawing --------------------------------------------
  const geo = useRef({ W: 0, H: 0, px: (x: number) => x, py: (y: number) => y });
  const layout = useCallback(() => {
    const cv = canvasRef.current,
      tr = traceRef.current;
    if (!cv || !tr) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = cv.parentElement!.clientWidth;
    const { bounds } = lap;
    const pad = W < 400 ? 10 : 28;
    const sc = (W - pad * 2) / (bounds.maxX - bounds.minX);
    const H = Math.round((bounds.maxY - bounds.minY) * sc + pad * 2);
    cv.width = W * dpr;
    cv.height = H * dpr;
    cv.style.height = `${H}px`;
    cv.getContext("2d")!.setTransform(dpr, 0, 0, dpr, 0, 0);
    tr.width = tr.parentElement!.clientWidth * dpr;
    tr.height = 90 * dpr;
    tr.style.height = "90px";
    tr.getContext("2d")!.setTransform(dpr, 0, 0, dpr, 0, 0);
    const v3 = view3dRef.current;
    if (v3) race.current?.resize(v3.clientWidth, v3.clientHeight);
    geo.current = {
      W,
      H,
      px: (x) => pad + (x - bounds.minX) * sc,
      py: (y) => H - pad - (y - bounds.minY) * sc,
    };
  }, [lap]);

  // ---- start / reset ----------------------------------------------------
  const start = useCallback(() => {
    if (phaseRef.current === "countdown" || phaseRef.current === "running") return;
    sound.unlock();
    st.current = { s: 0, v: 0, t: 0, incidents: 0, flash: 0, trace: [], armed: true };
    setResult(null);
    setPhase("countdown");
    setLights(0);
    lightsRef.current = 0;
    [1, 2, 3].forEach((i) =>
      setTimeout(() => {
        setLights(i);
        lightsRef.current = i;
        sound.beep(660, 0.14, "sine", 0.12);
      }, i * 450)
    );
    setTimeout(() => {
      setLights(0);
      lightsRef.current = 0;
      sound.beep(1320, 0.2, "sine", 0.12);
      st.current.v = samples[0].speed / 3.6; // flying lap, same as the ghost
      setPhase("running");
    }, 4 * 450 + 200);
  }, [setPhase, samples]);

  // ---- input ------------------------------------------------------------
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (!st.current.armed) return;
      const k = e.key.toLowerCase();
      if (["arrowup", "w"].includes(k)) {
        keys.current.gas = true;
        e.preventDefault();
        if (phaseRef.current === "idle" || phaseRef.current === "done") start();
      } else if (["arrowdown", "s", " "].includes(k)) {
        keys.current.brake = true;
        e.preventDefault();
      } else if (k === "c") {
        setCam(race.current?.toggleCamera() ?? "chase");
      } else if (k === "escape") {
        st.current.armed = false;
      }
    };
    const up = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (["arrowup", "w"].includes(k)) keys.current.gas = false;
      if (["arrowdown", "s", " "].includes(k)) keys.current.brake = false;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [start]);

  // disarm when scrolled away
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      visibleRef.current = e.isIntersecting;
      if (!e.isIntersecting) {
        st.current.armed = false;
        keys.current = { gas: false, brake: false };
      }
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // ---- 3D view: loaded when the section gets close, 2D map stays as minimap/fallback
  useEffect(() => {
    const el = wrapRef.current;
    const cv = view3dRef.current;
    if (!el || !cv) return;
    let cancelled = false;
    const boot = async () => {
      try {
        const probe = document.createElement("canvas");
        if (!probe.getContext("webgl2") && !probe.getContext("webgl")) return;
        const { createRace } = await import("@/lib/race3d");
        if (cancelled) return;
        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        race.current = createRace(cv, lap, { reducedMotion });
        setReady3d(true);
      } catch (e) {
        console.error("[race3d]", e);
      }
    };
    const near = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          near.disconnect();
          void boot();
        }
      },
      { rootMargin: "700px 0px" }
    );
    near.observe(el);
    return () => {
      cancelled = true;
      near.disconnect();
      race.current?.dispose();
      race.current = null;
    };
  }, [lap]);

  // re-measure once the 3D view takes over (the 2D map shrinks to a minimap)
  useEffect(() => {
    if (ready3d) layout();
  }, [ready3d, layout]);

  // ---- main loop --------------------------------------------------------
  useEffect(() => {
    layout();
    const ro = new ResizeObserver(layout);
    if (wrapRef.current) ro.observe(wrapRef.current);
    let raf = 0;
    let last = performance.now();
    let frame = 0;

    const lookupT = (s: number) => {
      const f = s / STEP;
      const i = Math.min(N - 2, Math.floor(f));
      return samples[i].t + (samples[i + 1].t - samples[i].t) * (f - i);
    };

    const loop = (now: number) => {
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      const S = st.current;
      const running = phaseRef.current === "running";

      if (running) {
        const i = Math.min(N - 1, Math.floor(S.s / STEP));
        const lim = samples[i].limit / 3.6;
        const { gas, brake } = keys.current;
        const a = brake ? -BRK : gas ? ACC * (1 - S.v / (V_MAX * 1.05)) : -(1.2 + 0.00035 * S.v * S.v);
        S.v = Math.max(0, Math.min(V_MAX, S.v + a * dt));
        if (S.v > lim * GRIP_MARGIN) {
          S.v = lim * 0.45;
          S.incidents++;
          S.flash = 1.2;
          sound.beep(160, 0.35, "sawtooth", 0.08);
        }
        S.s += S.v * dt;
        S.t += dt;
        S.flash = Math.max(0, S.flash - dt);
        if (!S.trace.length || S.s - S.trace[S.trace.length - 1].s > 10) S.trace.push({ s: S.s, v: S.v });
        if (sound.isUnlocked()) sound.engine(S.v / V_MAX);

        if (S.s >= lap.length) {
          S.s = lap.length - 0.01;
          const time = S.t;
          const delta = time - lap.lapTime;
          let pb = false;
          try {
            const b = localStorage.getItem(BEST);
            if (!b || time < +b) {
              localStorage.setItem(BEST, String(time));
              setBest(time);
              pb = true;
            }
          } catch {}
          setResult({ time, delta, incidents: S.incidents, pb });
          setPhase("done");
          S.armed = true;
          sound.engine(0);
          sound.radio();
        }
      }

      // draw track + cars
      const cv = canvasRef.current;
      const g = cv?.getContext("2d");
      const { W, H, px, py } = geo.current;
      if (g && W) {
        g.clearRect(0, 0, W, H);
        g.lineJoin = "round";
        g.lineCap = "round";
        const z = Math.max(0.45, Math.min(1, W / 650));
        g.strokeStyle = "#2c2c33";
        g.lineWidth = 22 * z;
        g.beginPath();
        samples.forEach((p, k) => (k ? g.lineTo(px(p.x), py(p.y)) : g.moveTo(px(p.x), py(p.y))));
        g.closePath();
        g.stroke();
        const [b1, b2] = lap.sectorBounds;
        [0, 1, 2].forEach((sct) => {
          g.strokeStyle = SECTOR_COLORS[sct];
          g.globalAlpha = 0.5;
          g.lineWidth = 2;
          g.beginPath();
          let started = false;
          samples.forEach((p) => {
            const inS = sct === 0 ? p.d < b1 : sct === 1 ? p.d >= b1 && p.d < b2 : p.d >= b2;
            if (!inS) return;
            if (!started) {
              g.moveTo(px(p.x), py(p.y));
              started = true;
            } else g.lineTo(px(p.x), py(p.y));
          });
          g.stroke();
          g.globalAlpha = 1;
        });
        // driven line
        if (S.s > 0) {
          g.strokeStyle = "#d40000";
          g.lineWidth = 3;
          g.beginPath();
          const upto = Math.floor(S.s / STEP);
          for (let k = 0; k <= upto && k < N; k++) {
            if (k) g.lineTo(px(samples[k].x), py(samples[k].y));
            else g.moveTo(px(samples[k].x), py(samples[k].y));
          }
          g.stroke();
        }
        // start line
        g.fillStyle = "#f5f3ef";
        g.fillRect(px(samples[0].x) - 2, py(samples[0].y) - 14, 4, 28);
        // corners
        if (W >= 400) {
          g.font = "11px ui-monospace, monospace";
          g.fillStyle = "#a7a7b0";
          lap.corners.forEach((c) => g.fillText(c.name, px(c.x) + 14, py(c.y) - 10));
        }

        // ghost
        if (phaseRef.current !== "idle") {
          const gi = idxAtTime(samples, Math.min(S.t, lap.lapTime));
          const gp = samples[Math.min(N - 1, gi)];
          g.fillStyle = "rgba(245,243,239,0.35)";
          g.beginPath();
          g.arc(px(gp.x), py(gp.y), 9 * z, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = "#f5f3ef";
          g.beginPath();
          g.arc(px(gp.x), py(gp.y), 4 * z, 0, Math.PI * 2);
          g.fill();
        }
        // player car (rotated)
        const ci = Math.min(N - 1, Math.floor(S.s / STEP));
        const p0 = samples[ci],
          p1 = samples[(ci + 2) % N];
        const ang = Math.atan2(py(p1.y) - py(p0.y), px(p1.x) - px(p0.x));
        g.save();
        g.translate(px(p0.x), py(p0.y));
        g.rotate(ang);
        g.scale(z, z);
        if (S.flash > 0) {
          g.fillStyle = "rgba(212,0,0,0.35)";
          g.beginPath();
          g.arc(0, 0, 20, 0, Math.PI * 2);
          g.fill();
        }
        g.fillStyle = "#141417";
        g.fillRect(-11, -8, 5, 16); // rear wing
        g.fillRect(8, -7, 3, 14); // front wing
        g.fillRect(-7, -8.5, 5, 3);
        g.fillRect(-7, 5.5, 5, 3);
        g.fillRect(3, -8, 4, 3);
        g.fillRect(3, 5, 4, 3);
        g.fillStyle = "#d40000";
        g.beginPath();
        g.moveTo(-9, -3);
        g.lineTo(6, -2.5);
        g.lineTo(12, -1);
        g.lineTo(12, 1);
        g.lineTo(6, 2.5);
        g.lineTo(-9, 3);
        g.closePath();
        g.fill();
        g.restore();
      }

      // 3D view
      if (race.current && visibleRef.current) {
        let ghostS = 0;
        if (phaseRef.current !== "idle") {
          const gt = Math.min(S.t, lap.lapTime);
          const gi = Math.max(1, Math.min(N - 1, idxAtTime(samples, gt)));
          const a = samples[gi - 1],
            b = samples[gi];
          ghostS = a.d + (b.d - a.d) * Math.max(0, Math.min(1, (gt - a.t) / Math.max(1e-6, b.t - a.t)));
        }
        race.current.render({ s: S.s, v: S.v, ghostS, flash: S.flash, phase: phaseRef.current, lights: lightsRef.current, dt });
      }

      // telemetry trace: ghost vs you
      const tc = traceRef.current;
      const tg = tc?.getContext("2d");
      if (tg && tc) {
        const TW = tc.clientWidth,
          TH = 90;
        tg.clearRect(0, 0, TW, TH);
        const X = (s: number) => (s / lap.length) * TW;
        const Y = (v: number) => TH - 6 - (v / V_MAX) * (TH - 12);
        tg.strokeStyle = "rgba(245,243,239,0.35)";
        tg.lineWidth = 1.2;
        tg.beginPath();
        for (let k = 0; k < N; k += 2) {
          if (k) tg.lineTo(X(samples[k].d), Y(samples[k].speed / 3.6));
          else tg.moveTo(X(samples[k].d), Y(samples[k].speed / 3.6));
        }
        tg.stroke();
        if (S.trace.length > 1) {
          tg.strokeStyle = "#d40000";
          tg.lineWidth = 2;
          tg.beginPath();
          S.trace.forEach((p, k) => (k ? tg.lineTo(X(p.s), Y(p.v)) : tg.moveTo(X(p.s), Y(p.v))));
          tg.stroke();
        }
      }

      // HUD (throttled)
      if (frame++ % 4 === 0) {
        let brakeWarn = false;
        if (running) {
          const i0 = Math.floor(S.s / STEP);
          for (let k = 1; k <= 90; k += 2) {
            const j = Math.min(N - 1, i0 + k);
            const lim = samples[j].limit / 3.6;
            const dist = k * STEP;
            if (S.v * S.v - lim * lim > 2 * BRK * dist * 0.92) {
              brakeWarn = true;
              break;
            }
          }
        }
        setHud({
          speed: S.v * 3.6,
          gear: gearFor(S.v * 3.6),
          t: S.t,
          delta: S.s > 5 ? S.t - lookupT(S.s) : 0,
          brakeWarn,
          flash: S.flash > 0,
          incidents: S.incidents,
          progress: S.s / lap.length,
        });
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [lap, samples, N, layout, setPhase]);

  const press = (k: "gas" | "brake", v: boolean) => {
    st.current.armed = true;
    keys.current[k] = v;
    if (v && k === "gas" && (phaseRef.current === "idle" || phaseRef.current === "done")) start();
  };

  const verdict = (r: NonNullable<typeof result>) =>
    r.delta < 0
      ? `You beat the optimiser by ${Math.abs(r.delta).toFixed(3)}s. Absolutely mega.`
      : r.delta < 1
        ? "Within a second of the perfect lap. That's a points finish."
        : r.incidents > 2
          ? "Lots of track limits. Brake earlier, carry it smoothly."
          : "Solid lap. Watch the BRAKE warnings to find the time.";

  return (
    <section id="hot-lap" className="carbon py-24 md:py-32">
      <div className="mx-auto max-w-7xl px-4 md:px-8">
        <SectionHeader
          onCarbon
          sector="S2"
          index="05"
          kicker="Hot lap"
          title="Your turn to drive."
          intro="Same physics as the Data Lab, now in 3D. Steering is automatic, you work the pedals: hold ↑ / W for throttle, ↓ / S / Space to brake, C to switch camera, or use the pedals on touch. Beat the ghost car: it drives the mathematically optimal lap, but it leaves 5% of grip on the table."
        />

        <Reveal>
          <div ref={wrapRef} className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
            <div
              className="relative cursor-pointer select-none rounded-xl border border-line-carbon bg-carbon-2/60 p-3"
              onClick={() => {
                st.current.armed = true;
                if (phaseRef.current === "idle" || phaseRef.current === "done") start();
              }}
            >
              <canvas
                ref={view3dRef}
                className={`block aspect-[4/3] w-full rounded-lg bg-[#17141a] sm:aspect-[16/9] ${ready3d ? "" : "hidden"}`}
                aria-label="Hot lap, 3D chase view"
                role="img"
              />
              <div
                className={
                  ready3d
                    ? "pointer-events-none absolute left-5 top-5 w-[30%] max-w-[200px] rounded-md border border-line-carbon bg-carbon/70 backdrop-blur-sm"
                    : ""
                }
              >
                <canvas ref={canvasRef} className="block w-full" aria-label="Hot lap track map" role="img" />
              </div>
              {ready3d && phase !== "idle" && (
                <button
                  className="absolute right-5 top-5 rounded-md border border-line-carbon bg-carbon/75 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-paper backdrop-blur-sm hover:border-rosso"
                  onClick={(e) => {
                    e.stopPropagation();
                    setCam(race.current?.toggleCamera() ?? "chase");
                  }}
                >
                  Cam: {cam === "chase" ? "Chase" : "Onboard"} <span className="hidden text-on-carbon-muted sm:inline">· C</span>
                </button>
              )}

              {/* overlays */}
              {phase === "idle" && (
                <div className={`absolute inset-0 grid place-items-center rounded-xl ${ready3d ? "bg-gradient-to-t from-carbon/80 via-carbon/20 to-transparent" : "bg-carbon/60 backdrop-blur-[2px]"}`}>
                  <div className="text-center">
                    <p className="font-mono text-xs uppercase tracking-[0.3em] text-on-carbon-muted">Circuito 13 · 1 lap</p>
                    <p className="mt-3 text-3xl font-black uppercase text-paper md:text-5xl">Click or press ↑ to start</p>
                    {best && <p className="mt-3 font-mono text-sm text-on-carbon-muted">Your best: {formatLap(best)}</p>}
                  </div>
                </div>
              )}
              {phase === "countdown" && (
                <div className="absolute inset-0 grid place-items-center">
                  <div className="flex gap-3 rounded-xl bg-carbon/80 p-4">
                    {[1, 2, 3].map((i) => (
                      <span
                        key={i}
                        className="h-10 w-10 rounded-full"
                        style={{ background: lights >= i ? "var(--rosso)" : "var(--carbon-3)", boxShadow: lights >= i ? "0 0 24px 4px rgba(212,0,0,.8)" : "none" }}
                      />
                    ))}
                  </div>
                </div>
              )}
              {phase === "running" && hud.brakeWarn && (
                <div className="pointer-events-none absolute left-1/2 top-4 -translate-x-1/2 animate-pulse rounded-md bg-rosso px-4 py-1.5 font-mono text-sm font-bold uppercase tracking-[0.3em] text-paper">
                  Brake
                </div>
              )}
              {phase === "running" && hud.flash && (
                <div className="pointer-events-none absolute left-1/2 top-14 -translate-x-1/2 rounded-md bg-yellow px-4 py-1.5 font-mono text-sm font-bold uppercase tracking-[0.2em] text-carbon">
                  Track limits!
                </div>
              )}
              {phase === "done" && result && (
                <div className="absolute inset-0 grid place-items-center rounded-xl bg-carbon/75 p-4 backdrop-blur-[2px]">
                  <div className="text-center">
                    <p className="font-mono text-xs uppercase tracking-[0.3em] text-rosso">{result.pb ? "Personal best!" : "Chequered flag"}</p>
                    <p className="mt-2 font-mono text-5xl font-bold text-paper tabular md:text-6xl">{formatLap(result.time)}</p>
                    <p className={`mt-2 font-mono text-lg font-bold tabular ${result.delta < 0 ? "text-green" : "text-rosso"}`}>
                      {result.delta < 0 ? "−" : "+"}
                      {Math.abs(result.delta).toFixed(3)}s vs optimal
                    </p>
                    <p className="mx-auto mt-3 max-w-sm text-on-carbon-muted">
                      <span className="text-rosso">RADIO ▸ </span>
                      {verdict(result)}
                    </p>
                    <button className="mt-5 rounded-md bg-rosso px-6 py-3 font-bold uppercase tracking-wide text-paper hover:bg-rosso-deep" onClick={(e) => (e.stopPropagation(), start())}>
                      Go again
                    </button>
                  </div>
                </div>
              )}

              <div className="mt-2 px-1">
                <div className="flex justify-between font-mono text-[10px] uppercase tracking-[0.16em] text-on-carbon-muted">
                  <span>Speed trace · <span className="text-rosso">you</span> vs ghost</span>
                  <span>{Math.round(hud.progress * 100)}%</span>
                </div>
                <canvas ref={traceRef} className="mt-1 block w-full" aria-hidden />
              </div>
            </div>

            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-3 font-mono">
                {[
                  ["Speed", `${hud.speed.toFixed(0)}`, "km/h"],
                  ["Gear", String(hud.gear), ""],
                  ["Lap", formatLap(hud.t), ""],
                  ["Δ Ghost", `${hud.delta >= 0 ? "+" : "−"}${Math.abs(hud.delta).toFixed(2)}`, "s"],
                  ["Incidents", String(hud.incidents), ""],
                  ["Best", best ? formatLap(best) : "—", ""],
                ].map(([k, v, u]) => (
                  <div key={k} className="rounded-lg border border-line-carbon bg-carbon-2/60 px-3 py-2.5">
                    <div className="text-[10px] uppercase tracking-[0.16em] text-on-carbon-muted">{k}</div>
                    <div
                      className={`text-2xl font-bold tabular ${
                        k === "Δ Ghost" ? (hud.delta <= 0 ? "text-green" : "text-rosso") : "text-paper"
                      }`}
                    >
                      {v}
                      <span className="ml-1 text-xs text-on-carbon-muted">{u}</span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="rounded-lg border border-line-carbon bg-carbon-2/60 p-4 text-sm text-on-carbon-muted">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-paper">Engineer&apos;s notes</p>
                <p className="mt-2">Optimal lap: <span className="font-mono text-paper">{formatLap(lap.lapTime)}</span>. Brake when the warning flashes, get back on the throttle at the apex. Over the grip limit and you lose it.</p>
              </div>
              {/* pedals (touch + mouse) */}
              <div className="mt-auto grid grid-cols-2 gap-3">
                {(
                  [
                    ["brake", "Brake", "bg-carbon-3"],
                    ["gas", "Throttle", "bg-green"],
                  ] as const
                ).map(([k, label, bg]) => (
                  <button
                    key={k}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      press(k, true);
                    }}
                    onPointerUp={() => press(k, false)}
                    onPointerLeave={() => press(k, false)}
                    onContextMenu={(e) => e.preventDefault()}
                    className={`touch-none select-none rounded-xl ${bg} py-6 font-mono text-sm font-bold uppercase tracking-[0.2em] ${k === "gas" ? "text-carbon" : "text-paper"} active:scale-95`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
