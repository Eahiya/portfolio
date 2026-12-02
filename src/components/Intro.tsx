"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { intro } from "@/lib/hooks";
import { sound } from "@/lib/sound";

// Cinematic intro: data points stream across a carbon screen, five start
// lights come on with beeps, then — lights out — the points snap together
// into the name. Shown once per session; skippable; skipped for reduced motion.

const SEEN = "eahiya-intro-seen";
type Phase = "gate" | "lights" | "form" | "exit" | "gone";

type P = { x: number; y: number; tx: number; ty: number; vx: number; s: number; c: number; d: number };

function textTargets(w: number, h: number, font: string) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  const size = Math.min(w * 0.16, 190);
  g.fillStyle = "#fff";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `900 ${size}px ${font}`;
  g.fillText("EAHIYA", w / 2, h * 0.46);
  g.font = `700 ${size * 0.32}px ${font}`;
  g.fillText("#13 · AI / ML / DATA", w / 2, h * 0.46 + size * 0.78);
  const data = g.getImageData(0, 0, w, h).data;
  const step = Math.max(4, Math.round(size / 26));
  const pts: [number, number][] = [];
  for (let y = 0; y < h; y += step)
    for (let x = 0; x < w; x += step) if (data[(y * w + x) * 4 + 3] > 128) pts.push([x, y]);
  return pts;
}

export function Intro() {
  const [phase, setPhase] = useState<Phase>("gate");
  const [lit, setLit] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const phaseRef = useRef<Phase>("gate");
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const go = useCallback((p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  }, []);

  const finish = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current.length = 0;
    try {
      sessionStorage.setItem(SEEN, "1");
    } catch {}
    go("exit");
    intro.done();
    timers.current.push(setTimeout(() => go("gone"), 900));
  }, [go]);

  // Skip entirely on repeat visits / reduced motion
  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem(SEEN) === "1";
    } catch {}
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (seen || reduce) {
      const t = setTimeout(() => {
        go("gone");
        intro.done();
      }, 0);
      return () => clearTimeout(t);
    }
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [go]);

  useEffect(() => {
    if (phase === "exit" || phase === "gone") document.documentElement.style.overflow = "";
  }, [phase]);

  const start = useCallback(
    (withSound: boolean) => {
      if (phaseRef.current !== "gate") return;
      if (withSound) {
        sound.unlock();
        if (!sound.isEnabled()) sound.setEnabled(true);
      }
      go("lights");
      for (let i = 1; i <= 5; i++)
        timers.current.push(
          setTimeout(() => {
            setLit(i);
            sound.beep(660, 0.16, "sine", 0.14);
          }, i * 520)
        );
      const hold = 5 * 520 + 500 + Math.random() * 700;
      timers.current.push(
        setTimeout(() => {
          setLit(0);
          go("form");
          sound.launch();
        }, hold)
      );
      timers.current.push(setTimeout(finish, hold + 2300));
    },
    [go, finish]
  );

  // Keyboard: Enter/Space = start, Esc = skip
  useEffect(() => {
    if (phase === "gone" || phase === "exit") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
      else if ((e.key === "Enter" || e.key === " ") && phaseRef.current === "gate") {
        e.preventDefault();
        start(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, start, finish]);

  // Particle field
  useEffect(() => {
    if (phase === "gone") return;
    const cv = canvasRef.current;
    if (!cv) return;
    const g = cv.getContext("2d");
    if (!g) return;
    let raf = 0;
    let parts: P[] = [];
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let W = 0,
      H = 0;

    const setup = async () => {
      W = window.innerWidth;
      H = window.innerHeight;
      cv.width = W * dpr;
      cv.height = H * dpr;
      cv.style.width = `${W}px`;
      cv.style.height = `${H}px`;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      try {
        await document.fonts.ready;
      } catch {}
      const font = getComputedStyle(document.body).fontFamily || "sans-serif";
      const targets = textTargets(W, H, font);
      parts = targets.map(([tx, ty]) => ({
        x: Math.random() * W,
        y: Math.random() * H,
        tx,
        ty,
        vx: 0.6 + Math.random() * 3.2,
        s: Math.random() < 0.12 ? 2.2 : 1.4,
        c: Math.random(),
        d: Math.random() * 0.5,
      }));
    };
    void setup();

    let formT = 0;
    const draw = () => {
      g.clearRect(0, 0, W, H);
      const p = phaseRef.current;
      if (p === "form" || p === "exit") formT = Math.min(1, formT + 0.018);
      for (const q of parts) {
        if (formT === 0) {
          q.x += q.vx;
          if (q.x > W) {
            q.x = -4;
            q.y = Math.random() * H;
          }
        } else {
          const k = Math.min(1, Math.max(0, (formT - q.d * 0.5) / 0.55));
          const e = 1 - Math.pow(1 - k, 3);
          q.x += (q.tx - q.x) * (0.06 + e * 0.25);
          q.y += (q.ty - q.y) * (0.06 + e * 0.25);
        }
        g.fillStyle =
          formT > 0.6 ? (q.c < 0.2 ? "#d40000" : "#f5f3ef") : q.c < 0.08 ? "#d40000" : q.c < 0.5 ? "rgba(245,243,239,0.55)" : "rgba(245,243,239,0.22)";
        g.fillRect(q.x, q.y, q.s, q.s);
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    const onResize = () => void setup();
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  }, [phase === "gone"]); // eslint-disable-line react-hooks/exhaustive-deps

  if (phase === "gone") return null;

  return (
    <div
      className={`carbon fixed inset-0 z-[100] overflow-hidden transition-transform duration-[850ms] ease-[cubic-bezier(.76,0,.24,1)] ${
        phase === "exit" ? "-translate-y-full" : "translate-y-0"
      }`}
      aria-label="Intro"
    >
      <canvas ref={canvasRef} className="absolute inset-0" aria-hidden />
      {/* trailing racing stripe on exit */}
      <div className="stripe absolute inset-x-0 bottom-0 h-3" />

      {/* start lights gantry */}
      <div
        className={`absolute left-1/2 top-[12%] flex -translate-x-1/2 gap-2 transition-opacity duration-500 md:gap-3 ${
          phase === "form" || phase === "exit" ? "opacity-0" : "opacity-100"
        }`}
        aria-hidden
      >
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="flex flex-col gap-1.5 rounded-lg border border-line-carbon bg-carbon p-2">
            {[0, 1].map((r) => (
              <span
                key={r}
                className="block h-6 w-6 rounded-full transition-all duration-75 md:h-9 md:w-9"
                style={{
                  background: lit >= i ? "var(--rosso)" : "var(--carbon-3)",
                  boxShadow: lit >= i ? "0 0 28px 6px rgba(212,0,0,0.8)" : "none",
                }}
              />
            ))}
          </div>
        ))}
      </div>

      {phase === "gate" && (
        <div className="absolute inset-x-0 bottom-[14%] flex flex-col items-center gap-5 px-6 text-center">
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-on-carbon-muted">
            Eahiya A · Portfolio · Season 2026
          </p>
          <button
            onClick={() => start(true)}
            autoFocus
            className="group relative rounded-full bg-rosso px-10 py-5 text-lg font-black uppercase tracking-[0.2em] text-paper shadow-[0_0_60px_rgba(212,0,0,0.45)] transition hover:scale-105 hover:bg-rosso-deep"
          >
            <span className="absolute inset-0 animate-ping rounded-full bg-rosso opacity-20" />
            Start engine
          </button>
          <div className="flex gap-6 font-mono text-xs uppercase tracking-[0.18em] text-on-carbon-muted">
            <button onClick={() => start(false)} className="hover:text-paper">
              Start muted
            </button>
            <button onClick={finish} className="hover:text-paper">
              Skip intro →
            </button>
          </div>
        </div>
      )}

      {phase !== "gate" && (
        <button
          onClick={finish}
          className="absolute bottom-6 right-6 font-mono text-xs uppercase tracking-[0.18em] text-on-carbon-muted hover:text-paper"
        >
          Skip ⏭
        </button>
      )}

      {(phase === "form" || phase === "exit") && (
        <p className="absolute inset-x-0 bottom-[16%] animate-pulse text-center font-mono text-sm uppercase tracking-[0.4em] text-rosso">
          Lights out — and away we go
        </p>
      )}
    </div>
  );
}
