"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ACC, BRK, LAT_G, STEP, V_MAX, formatLap, gearFor, generateLap, rpmFor, type Sample } from "@/lib/telemetry";
import type { CamMode } from "@/lib/race3d";
import { sound } from "@/lib/sound";
import { Reveal, SectionHeader } from "./ui";

type Phase = "idle" | "countdown" | "running" | "done";
const BEST = "eahiya-best-lap";
const GRIP_MARGIN = 1.05; // you can carry 5% more than the ghost's line before losing it
const SECTOR_COLORS = ["#8b3fd9", "#14a44d", "#e8b100"];
const BEST_SECTORS = "eahiya-best-sectors";
const DRS_GAIN = 1.06; // DRS open: less drag, ~6% more top speed
// track layout, matching the 3D world (race3d): half width, kerb, barrier distance from the centreline
const TRACK_HALF = 6.5;
const KERB = 1.4;
const BARRIER = 18.5;
const STEERING = "eahiya-steering";
const STEER_GRIP = 1.2; // manual steering: grip in hand so you can correct at the limit
const STEER_ASSIST = 0.8; // the wheel settles at 80% of the lock a corner needs; you add the rest
const CAM_LABEL: Record<CamMode, string> = { chase: "Chase", tcam: "T-cam", tv: "TV" };
// split colours, F1-style: purple = faster than the optimal ghost, green = personal best, yellow = slower
const SPLIT = { purple: "#a855f7", green: "#22c55e", yellow: "#eab308" } as const;
type Split = { sector: number; time: number; delta: number; color: keyof typeof SPLIT };
type Race = ReturnType<typeof import("@/lib/race3d")["createRace"]>;

const newRun = () => ({ s: 0, v: 0, t: 0, incidents: 0, flash: 0, lat: 0, yaw: 0, steer: 0, off: false, trace: [] as { s: number; v: number }[], armed: false, drs: false, sector: 0, splits: [] as number[], lastSplitT: 0 });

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
  const keys = useRef({ gas: false, brake: false, left: false, right: false });
  // manual steering (arrow keys) or the original auto-steer, where you only work the pedals
  const [manual, setManualState] = useState(true);
  const manualRef = useRef(true);
  const setManual = useCallback((m: boolean) => {
    manualRef.current = m;
    setManualState(m);
    try {
      localStorage.setItem(STEERING, m ? "manual" : "auto");
    } catch {}
  }, []);
  // track curvature (1/m, + = left), from the lap model
  const curv = useMemo(() => {
    const n = samples.length;
    const w = (i: number) => ((i % n) + n) % n;
    const head = samples.map((_, i) => Math.atan2(samples[w(i + 1)].y - samples[w(i - 1)].y, samples[w(i + 1)].x - samples[w(i - 1)].x));
    let k = samples.map((_, i) => {
      let d = head[w(i + 1)] - head[w(i - 1)];
      d = Math.atan2(Math.sin(d), Math.cos(d));
      return d / (2 * STEP);
    });
    for (let pass = 0; pass < 2; pass++) k = k.map((_, i) => (k[w(i - 1)] + k[i] + k[w(i + 1)]) / 3);
    return k;
  }, [samples]);
  const st = useRef(newRun());
  // DRS zones: long full-throttle runs (start after 60 m, close 20 m before the end)
  const drsZones = useMemo(() => {
    const z: [number, number][] = [];
    let s0 = -1;
    samples.forEach((p, i) => {
      const flat = p.throttle >= 100 && p.brake === 0;
      if (flat && s0 < 0) s0 = p.d;
      if ((!flat || i === samples.length - 1) && s0 >= 0) {
        if (p.d - s0 > 420) z.push([s0 + 60, p.d - 20]);
        s0 = -1;
      }
    });
    return z;
  }, [samples]);
  const inDrs = useCallback((s: number) => drsZones.some(([a, b]) => s >= a && s <= b), [drsZones]);
  const phaseRef = useRef<Phase>("idle");
  const view3dRef = useRef<HTMLCanvasElement>(null);
  const race = useRef<Race | null>(null);
  const lightsRef = useRef(0);
  const visibleRef = useRef(false);
  const [ready3d, setReady3d] = useState(false);
  const [cam, setCam] = useState<CamMode>("chase");
  const [split, setSplit] = useState<Split | null>(null);

  const [phase, setPhaseState] = useState<Phase>("idle");
  const [lights, setLights] = useState(0);
  const [hud, setHud] = useState({ speed: 0, gear: 1, t: 0, delta: 0, brakeWarn: false, flash: false, incidents: 0, progress: 0, rpm: 4200, drs: "off" as "off" | "avail" | "open" });
  const [best, setBest] = useState<number | null>(null);
  const [result, setResult] = useState<{ time: number; delta: number; incidents: number; pb: boolean; splits: Split[] } | null>(null);

  const setPhase = useCallback((p: Phase) => {
    phaseRef.current = p;
    setPhaseState(p);
  }, []);

  useEffect(() => {
    const r = requestAnimationFrame(() => {
      try {
        const b = localStorage.getItem(BEST);
        if (b) setBest(+b);
        if (localStorage.getItem(STEERING) === "auto") {
          manualRef.current = false;
          setManualState(false);
        }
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
    st.current = { ...newRun(), armed: true };
    setResult(null);
    setSplit(null);
    setPhase("countdown");
    setLights(0);
    lightsRef.current = 0;
    // five red lights, one every 0.6 s, then a random hold before lights out (like F1)
    [1, 2, 3, 4, 5].forEach((i) =>
      setTimeout(() => {
        setLights(i);
        lightsRef.current = i;
        sound.beep(620, 0.12, "sine", 0.1);
      }, i * 600)
    );
    const go = 5 * 600 + 300 + Math.random() * 700;
    setTimeout(() => {
      setLights(0);
      lightsRef.current = 0;
      st.current.v = samples[0].speed / 3.6; // flying lap, same as the ghost
      setPhase("running");
    }, go);
  }, [setPhase, samples]);

  const toggleDrs = useCallback(() => {
    const S = st.current;
    if (phaseRef.current !== "running") return;
    if (S.drs) S.drs = false;
    else if (inDrs(S.s)) {
      S.drs = true;
      sound.beep(1700, 0.05, "square", 0.05);
    }
  }, [inDrs]);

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
      } else if (k === "arrowleft" || k === "arrowright") {
        keys.current[k === "arrowleft" ? "left" : "right"] = true;
        e.preventDefault();
      } else if (k === "m") {
        setManual(!manualRef.current);
      } else if (k === "c") {
        setCam(race.current?.toggleCamera() ?? "chase");
      } else if (k === "d") {
        toggleDrs();
      } else if (k === "escape") {
        st.current.armed = false;
      }
    };
    const up = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (["arrowup", "w"].includes(k)) keys.current.gas = false;
      if (["arrowdown", "s", " "].includes(k)) keys.current.brake = false;
      if (k === "arrowleft") keys.current.left = false;
      if (k === "arrowright") keys.current.right = false;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [start, toggleDrs, setManual]);

  // disarm when scrolled away
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      visibleRef.current = e.isIntersecting;
      if (!e.isIntersecting) {
        st.current.armed = false;
        keys.current = { gas: false, brake: false, left: false, right: false };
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
        race.current = createRace(cv, lap, { reducedMotion, drsZones });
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
  }, [lap, drsZones]);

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
        if (S.drs && (brake || !inDrs(S.s))) S.drs = false; // DRS closes on the brakes or at the end of the zone
        const top = V_MAX * (S.drs ? DRS_GAIN : 1);
        const a = brake ? -BRK : gas ? ACC * (1 - S.v / (top * 1.05)) : -(1.2 + 0.00035 * S.v * S.v * (S.drs ? 0.8 : 1));
        S.v = Math.max(0, Math.min(top, S.v + a * dt));
        if (manualRef.current) {
          // Steering: the wheel ramps toward the key held. The car turns as tightly as the wheel
          // asks, up to what the tyres can hold (v²·κ ≤ grip), so too much speed means understeer.
          const kTrack = curv[i];
          // Light assist: with no key held the wheel settles at most of the lock the corner
          // needs, so the car drifts wide slowly instead of going straight on. Keys add to it.
          const want = (keys.current.left ? 1 : 0) - (keys.current.right ? 1 : 0);
          const vv = Math.max(S.v, 3);
          const auth = Math.min(1 / 8, 1.8 / vv); // curvature at full lock
          const base = Math.max(-1, Math.min(1, (STEER_ASSIST * curv[Math.min(N - 1, i + 2)]) / auth));
          const target = Math.max(-1, Math.min(1, base + want));
          const rate = want === 0 ? 5 : want * (S.steer - base) < 0 ? 6 : 4;
          S.steer += Math.max(-rate * dt, Math.min(rate * dt, target - S.steer));
          const beyond = Math.abs(S.lat) > TRACK_HALF + KERB;
          const kWant = S.steer * auth;
          const kCap = (LAT_G * STEER_GRIP * (beyond ? 0.55 : 1)) / (vv * vv);
          const kCar = Math.max(-kCap, Math.min(kCap, kWant));
          if (Math.abs(kWant) > kCap * 1.1 && S.v > 18 && Math.random() < dt * 6) sound.skid(0.25);
          const ds = ((S.v * Math.cos(S.yaw)) / Math.max(0.3, 1 - kTrack * S.lat)) * dt;
          S.yaw = Math.max(-0.9, Math.min(0.9, S.yaw + (S.v * kCar * dt - kTrack * ds)));
          S.lat += S.v * Math.sin(S.yaw) * dt;
          // grass and gravel slow you down; all four wheels past the kerb is a track-limits strike
          if (beyond) S.v = Math.max(0, S.v - (6 + 0.004 * S.v * S.v) * dt);
          if (Math.abs(S.lat) > TRACK_HALF + KERB + 1) {
            if (!S.off) {
              S.off = true;
              S.incidents++;
              S.flash = 1.2;
              S.drs = false;
              sound.skid(0.6);
            }
          } else if (Math.abs(S.lat) < TRACK_HALF) S.off = false;
          // the barrier: bounce off and lose a lot of speed
          if (Math.abs(S.lat) > BARRIER - 1.1) {
            S.lat = Math.sign(S.lat) * (BARRIER - 1.1);
            S.yaw = -S.yaw * 0.3;
            S.v *= 0.55;
            S.flash = 1.2;
            sound.skid(1);
          }
          S.s += ds;
        } else {
          if (S.v > lim * GRIP_MARGIN) {
            S.v = lim * 0.45;
            S.incidents++;
            S.flash = 1.2;
            S.drs = false;
            sound.skid(0.9);
          }
          S.s += S.v * dt;
        }
        S.t += dt;
        S.flash = Math.max(0, S.flash - dt);
        if (!S.trace.length || S.s - S.trace[S.trace.length - 1].s > 10) S.trace.push({ s: S.s, v: S.v });
        if (sound.isUnlocked()) sound.engine(S.v / V_MAX, gas && !brake ? 1 : 0);

        // sector splits
        const bounds = [...lap.sectorBounds, lap.length];
        if (S.sector < 3 && S.s >= bounds[S.sector]) {
          const time = S.t - S.lastSplitT;
          S.lastSplitT = S.t;
          S.splits.push(time);
          const n = S.sector;
          S.sector++;
          let bestS: number[] = [];
          try {
            bestS = JSON.parse(localStorage.getItem(BEST_SECTORS) || "[]");
          } catch {}
          const color: Split["color"] = time < lap.sectors[n] ? "purple" : !bestS[n] || time < bestS[n] ? "green" : "yellow";
          if (!bestS[n] || time < bestS[n]) {
            bestS[n] = time;
            try {
              localStorage.setItem(BEST_SECTORS, JSON.stringify(bestS));
            } catch {}
          }
          setSplit({ sector: n + 1, time, delta: time - lap.sectors[n], color });
        }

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
          const ss = S.splits.map((t, n) => ({ sector: n + 1, time: t, delta: t - lap.sectors[n], color: (t < lap.sectors[n] ? "purple" : "green") as Split["color"] }));
          setResult({ time, delta, incidents: S.incidents, pb, splits: ss });
          setPhase("done");
          S.armed = true;
          sound.engine(0);
          sound.radio();
        }
      }

      // revving on the grid while the lights come on
      if (phaseRef.current === "countdown" && sound.isUnlocked()) sound.engine(0.2 + Math.random() * 0.05 + (keys.current.gas ? 0.05 : 0), 0.8);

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
        const ang = Math.atan2(py(p1.y) - py(p0.y), px(p1.x) - px(p0.x)) - (manualRef.current ? S.yaw : 0);
        // manual steering: shift sideways off the centreline (left normal of the track direction)
        const tl = Math.hypot(p1.x - p0.x, p1.y - p0.y) || 1;
        const off = manualRef.current ? S.lat : 0;
        const cx0 = p0.x - ((p1.y - p0.y) / tl) * off,
          cy0 = p0.y + ((p1.x - p0.x) / tl) * off;
        g.save();
        g.translate(px(cx0), py(cy0));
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
        race.current.render({
          s: S.s,
          v: S.v,
          ghostS,
          flash: S.flash,
          phase: phaseRef.current,
          lights: lightsRef.current,
          throttle: running && keys.current.gas ? 1 : 0,
          brake: running && keys.current.brake ? 1 : 0,
          drs: S.drs,
          dt,
          ...(manualRef.current ? { lat: S.lat, yaw: S.yaw, steer: S.steer } : {}),
        });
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
          rpm: running ? rpmFor(S.v * 3.6) : 4200,
          drs: S.drs ? "open" : running && inDrs(S.s) ? "avail" : "off",
        });
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [lap, samples, N, layout, setPhase, inDrs, curv]);

  // sector banner disappears after a moment
  useEffect(() => {
    if (!split) return;
    const id = setTimeout(() => setSplit(null), 2600);
    return () => clearTimeout(id);
  }, [split]);

  const press = (k: "gas" | "brake" | "left" | "right", v: boolean) => {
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
          intro="Same physics as the Data Lab, in 3D. You drive it: ← / → to steer, hold ↑ / W for throttle, ↓ / S / Space to brake, D for DRS on the straights, C to switch camera. Prefer to just work the pedals? Switch steering to Auto (M). Touch screens get a wheel and pedals. Beat the ghost car: it drives the mathematically optimal lap, but it never opens DRS and leaves 5% of grip on the table."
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
                    ? "pointer-events-none absolute bottom-[122px] left-5 w-[30%] max-w-[200px] rounded-md border border-line-carbon bg-carbon/70 backdrop-blur-sm sm:bottom-auto sm:top-5"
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
                  Cam: {CAM_LABEL[cam]} <span className="hidden text-on-carbon-muted sm:inline">· C</span>
                </button>
              )}

              {/* shift lights + DRS + sector splits */}
              {ready3d && phase === "running" && (
                <div className="pointer-events-none absolute left-1/2 top-5 flex -translate-x-1/2 flex-col items-center gap-2">
                  <div className="flex gap-[3px] rounded-md bg-carbon/70 px-2 py-1.5 backdrop-blur-sm" aria-hidden>
                    {Array.from({ length: 15 }, (_, k) => {
                      const on = (hud.rpm - 8800) / 3400 > k / 15;
                      const flashAll = hud.rpm > 11900 && Math.floor(hud.t * 12) % 2 === 0;
                      const col = k < 5 ? "#22c55e" : k < 10 ? "#ef1c24" : "#3b82f6";
                      return <i key={k} className="h-2 w-2 rounded-full sm:h-2.5 sm:w-2.5" style={{ background: on || flashAll ? col : "#2a2a30", boxShadow: on ? `0 0 6px ${col}` : "none" }} />;
                    })}
                  </div>
                  {hud.drs !== "off" && (
                    <span className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.2em] ${hud.drs === "open" ? "bg-green text-carbon" : "animate-pulse border border-green text-green"}`}>
                      {hud.drs === "open" ? "DRS open" : "DRS · press D"}
                    </span>
                  )}
                  {split && (
                    <span className="rounded-md bg-carbon/85 px-3 py-1 font-mono text-xs font-bold tabular text-paper backdrop-blur-sm" style={{ borderLeft: `4px solid ${SPLIT[split.color]}` }}>
                      S{split.sector} {split.time.toFixed(3)}{" "}
                      <span style={{ color: SPLIT[split.color] }}>
                        {split.delta < 0 ? "−" : "+"}
                        {Math.abs(split.delta).toFixed(3)}
                      </span>
                    </span>
                  )}
                </div>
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
                  <div className="flex gap-2 rounded-xl bg-carbon/85 p-3 sm:gap-3 sm:p-4">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <div key={i} className="flex flex-col gap-1.5 rounded-md bg-[#0b0b0d] p-1.5">
                        {[0, 1].map((r) => (
                          <span
                            key={r}
                            className="h-6 w-6 rounded-full sm:h-9 sm:w-9"
                            style={{ background: lights >= i ? "var(--rosso)" : "#26262c", boxShadow: lights >= i ? "0 0 22px 3px rgba(212,0,0,.8)" : "none" }}
                          />
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {phase === "running" && hud.brakeWarn && (
                <div className="pointer-events-none absolute bottom-[132px] left-1/2 -translate-x-1/2 animate-pulse rounded-md bg-rosso px-4 py-1.5 font-mono text-sm font-bold uppercase tracking-[0.3em] text-paper">
                  Brake
                </div>
              )}
              {phase === "running" && hud.flash && (
                <div className="pointer-events-none absolute bottom-[176px] left-1/2 -translate-x-1/2 rounded-md bg-yellow px-4 py-1.5 font-mono text-sm font-bold uppercase tracking-[0.2em] text-carbon">
                  Track limits!
                </div>
              )}
              {phase === "done" && result && (
                <div className="absolute inset-0 grid place-items-center rounded-xl bg-carbon/70 p-4">
                  <div className="text-center">
                    <p className="font-mono text-xs uppercase tracking-[0.3em] text-rosso">{result.pb ? "Personal best!" : "Chequered flag"}</p>
                    <p className="mt-2 font-mono text-5xl font-bold text-paper tabular md:text-6xl">{formatLap(result.time)}</p>
                    <p className={`mt-2 font-mono text-lg font-bold tabular ${result.delta < 0 ? "text-green" : "text-rosso"}`}>
                      {result.delta < 0 ? "−" : "+"}
                      {Math.abs(result.delta).toFixed(3)}s vs optimal
                    </p>
                    {result.splits.length === 3 && (
                      <div className="mx-auto mt-3 flex justify-center gap-2 font-mono text-[11px] tabular">
                        {result.splits.map((sp) => (
                          <span key={sp.sector} className="rounded bg-carbon-2 px-2 py-1 text-paper" style={{ borderBottom: `3px solid ${SPLIT[sp.color]}` }}>
                            S{sp.sector} {sp.time.toFixed(2)}
                          </span>
                        ))}
                      </div>
                    )}
                    <p className="mx-auto mt-3 hidden max-w-sm text-on-carbon-muted sm:block">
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
                <p className="mt-2">Optimal lap: <span className="font-mono text-paper">{formatLap(lap.lapTime)}</span>. Brake at the boards or when the warning flashes, turn in, clip the apex and use all the track on the way out: the inside line is shorter, but all four wheels past the kerb is a strike. Open DRS on the {drsZones.length} straight{drsZones.length === 1 ? "" : "s"} to find the time the ghost leaves behind.</p>
              </div>
              {/* steering mode */}
              <button
                onClick={() => setManual(!manual)}
                aria-pressed={manual}
                className="mt-auto flex items-center justify-between rounded-xl border border-line-carbon px-4 py-3 font-mono text-xs font-bold uppercase tracking-[0.2em] text-paper transition-colors hover:border-rosso"
              >
                <span>
                  Steering · <span className={manual ? "text-rosso" : "text-on-carbon-muted"}>{manual ? "Manual" : "Auto"}</span>
                </span>
                <span className="text-[10px] text-on-carbon-muted">{manual ? "← → to steer · M" : "Pedals only · M"}</span>
              </button>
              {/* DRS + wheel + pedals (touch + mouse) */}
              <button
                onPointerDown={(e) => {
                  e.preventDefault();
                  st.current.armed = true;
                  toggleDrs();
                }}
                disabled={hud.drs === "off"}
                className={`touch-none select-none rounded-xl border py-3 font-mono text-xs font-bold uppercase tracking-[0.25em] transition-colors ${
                  hud.drs === "open"
                    ? "border-green bg-green text-carbon"
                    : hud.drs === "avail"
                      ? "border-green text-green"
                      : "border-line-carbon text-on-carbon-muted"
                }`}
              >
                DRS {hud.drs === "open" ? "open" : hud.drs === "avail" ? "· available" : "· straights only"}
              </button>
              <div className="grid grid-cols-2 gap-3">
                {(
                  [
                    ...(manual
                      ? ([
                          ["left", "◀ Left", "border border-line-carbon bg-carbon-2"],
                          ["right", "Right ▶", "border border-line-carbon bg-carbon-2"],
                        ] as const)
                      : []),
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
