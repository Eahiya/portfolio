"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { profile } from "@/data/profile";
import { film, intro } from "@/lib/hooks";
import { sound } from "@/lib/sound";

/** Set after the first entry; a refresh in the same tab then enters a little sooner. */
export const SEEN_KEY = "eahiya-intro-seen";

type Phase = "load" | "lights" | "ready" | "exit" | "gone";

const FILM_TIMEOUT = 4000; // stop waiting for YouTube after this (blocked, slow, etc.)
const MIN_TIME = 1600; // the counter never finishes faster than this
const AUTO_ENTER = 3500; // enter by itself if nobody clicks
const AUTO_ENTER_REPEAT = 1500; // quicker on a refresh in the same tab

const STATUS = ["Warming the tyres", "Loading the film", "Checking telemetry", "Grid ready"];

/**
 * Loader shown on every page load. The counter follows real loading (page, fonts,
 * and the opening film actually playing), then five start lights go out and a
 * red slab sweeps the screen away to reveal the film already running.
 */
export function Preloader() {
  const [phase, setPhase] = useState<Phase>("load");
  const [shown, setShown] = useState(0);
  const [lights, setLights] = useState(0);
  const [covered, setCovered] = useState(false);
  const done = useRef(false);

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

  // Progress: 30 page load, 25 fonts, 45 the film playing (or giving up on it).
  useEffect(() => {
    if (phase !== "load") return;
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
      const cap = Math.min(100, (el / MIN_TIME) * 100); // never faster than MIN_TIME
      const target = Math.min(real, cap);
      v += Math.max(0, target - v) * 0.12;
      if (target >= 100 && v > 99.4) v = 100;
      setShown(v);
      if (v >= 100) {
        setPhase("lights");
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

  // Five lights, then lights out.
  useEffect(() => {
    if (phase !== "lights") return;
    const ts: ReturnType<typeof setTimeout>[] = [];
    for (let i = 1; i <= 5; i++) ts.push(setTimeout(() => setLights(i), i * 200));
    ts.push(
      setTimeout(() => {
        setLights(0);
        setPhase("ready");
      }, 5 * 200 + 550)
    );
    return () => ts.forEach(clearTimeout);
  }, [phase]);

  const enter = useCallback((withSound: boolean) => {
    if (done.current) return;
    done.current = true;
    if (withSound) {
      sound.unlock();
      sound.setEnabled(true);
      film.wantSound();
    }
    try {
      sessionStorage.setItem(SEEN_KEY, "1");
    } catch {}
    setPhase("exit");
  }, []);

  // Enter by itself after a while; Enter key works too.
  useEffect(() => {
    if (phase !== "ready") return;
    const repeat = document.documentElement.dataset.intro === "seen";
    const t = setTimeout(() => enter(false), repeat ? AUTO_ENTER_REPEAT : AUTO_ENTER);
    const onKey = (e: KeyboardEvent) => e.key === "Enter" && enter(false);
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [phase, enter]);

  // Sweep: the slab covers the screen, the loader drops out behind it, the slab leaves.
  useEffect(() => {
    if (phase !== "exit") return;
    const a = setTimeout(() => {
      setCovered(true);
      intro.done();
      document.documentElement.style.overflow = "";
    }, 480);
    const b = setTimeout(() => setPhase("gone"), 1000);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [phase]);

  if (phase === "gone") return null;
  const n = Math.floor(shown);
  const status = STATUS[Math.min(STATUS.length - 1, Math.floor(shown / 34))];

  return (
    <div className="preloader fixed inset-0 z-[100]" role="dialog" aria-modal="true" aria-label="Loading">
      {!covered && (
        <div className="absolute inset-0 isolate flex flex-col bg-paper px-5 pb-6 pt-5 md:px-10 md:pb-10 md:pt-8">
          <div className="page-grid !absolute" aria-hidden />

          {/* top bar */}
          <div className="relative flex items-start justify-between">
            <span className="flex items-end gap-0.5">
              <span className="headline text-5xl italic">EA</span>
              <span className="headline text-5xl italic text-rosso">13</span>
            </span>
            {phase === "load" && (
              <button onClick={() => enter(false)} className="label py-2 text-ink-muted hover:text-ink">
                Skip
              </button>
            )}
          </div>

          {/* lights */}
          <div className="relative flex flex-1 flex-col items-center justify-center gap-8">
            <div className="flex gap-3 md:gap-5" aria-hidden>
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex flex-col gap-2 rounded-[14px] bg-carbon p-2 md:p-2.5">
                  {[0, 1].map((r) => (
                    <span
                      key={r}
                      className="block h-7 w-7 rounded-full transition-[background,box-shadow] duration-100 md:h-10 md:w-10"
                      style={{
                        background: lights > i ? "var(--rosso)" : "var(--carbon-3)",
                        boxShadow: lights > i ? "0 0 22px 2px rgba(212,0,0,0.75)" : "none",
                      }}
                    />
                  ))}
                </div>
              ))}
            </div>

            <AnimatePresence>
              {phase === "ready" && (
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="flex flex-col items-center gap-4"
                >
                  <p className="headline text-6xl md:text-8xl">Lights out</p>
                  <div className="flex flex-wrap justify-center gap-3">
                    <button
                      onClick={() => enter(true)}
                      autoFocus
                      className="label flex items-center gap-2.5 rounded-[12px] bg-rosso px-6 py-4 text-paper transition hover:bg-rosso-deep"
                    >
                      <span aria-hidden>♪</span> Enter with sound
                    </button>
                    <button
                      onClick={() => enter(false)}
                      className="label rounded-[12px] border border-ink px-6 py-4 transition hover:bg-carbon hover:text-paper"
                    >
                      Enter
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* counter */}
          <div className="relative flex items-end justify-between gap-4">
            <div>
              <p className="label text-ink-muted" aria-live="polite">
                {phase === "load" ? status : phase === "lights" ? "Formation lap" : "Go"}
              </p>
              <p className="label mt-1">{profile.name} · #{profile.number}</p>
            </div>
            <p className="headline text-[clamp(7rem,26vw,22rem)] leading-[0.8] tabular" aria-hidden>
              {String(n).padStart(2, "0")}
            </p>
          </div>
          <div className="relative mt-4 h-[3px] w-full bg-paper-3">
            <div className="h-full bg-rosso" style={{ width: `${shown}%` }} />
          </div>
        </div>
      )}

      {phase === "exit" && (
        <motion.div
          aria-hidden
          initial={{ x: "-110%" }}
          animate={{ x: "110%" }}
          transition={{ duration: 0.95, ease: [0.76, 0, 0.24, 1] }}
          style={{ skewX: -18 }}
          className="absolute -inset-y-10 -left-1/2 w-[200%] bg-rosso"
        >
          <div className="absolute inset-y-0 right-[6%] w-6 bg-paper" />
        </motion.div>
      )}
    </div>
  );
}
