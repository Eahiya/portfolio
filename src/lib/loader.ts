"use client";

import { useCallback, useEffect, useState } from "react";
import { film, intro } from "./hooks";

export type LoaderPhase = "load" | "exit" | "gone";

const FILM_TIMEOUT = 4000; // stop waiting for the film after this (blocked, slow, etc.)
const MIN_TIME = 1500; // first visit: never finishes faster than this
const MIN_TIME_REPEAT = 600; // later page loads in the same session
const SEEN_KEY = "ea13:loaded";

// Read once per page load, so a preloader that remounts (or is swapped for another)
// doesn't count as a second visit.
let seen: boolean | null = null;
function seenBefore() {
  if (seen === null) {
    try {
      seen = sessionStorage.getItem(SEEN_KEY) === "1";
      sessionStorage.setItem(SEEN_KEY, "1");
    } catch {
      seen = false;
    }
  }
  return seen;
}

/**
 * The state every preloader shares: real loading progress (30 page load, 25 fonts,
 * 45 the opening film playing, or giving up on it), the page locked while it runs,
 * and a straight skip for reduced motion. The preloader owns its own exit and sets
 * the phase to "gone" when that's finished.
 */
export function useLoader() {
  const [phase, setPhase] = useState<LoaderPhase>("load");
  const [shown, setShown] = useState(0);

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

  useEffect(() => {
    if (phase === "exit") document.documentElement.style.overflow = "";
  }, [phase]);

  useEffect(() => {
    if (phase !== "load") return;
    const minTime = seenBefore() ? MIN_TIME_REPEAT : MIN_TIME;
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

  const skip = useCallback(() => setPhase((p) => (p === "load" ? "exit" : p)), []);
  const finish = useCallback(() => setPhase("gone"), []);
  return { phase, shown, skip, finish };
}
