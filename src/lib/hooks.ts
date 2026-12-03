"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { sound } from "./sound";

// ---- intro state -------------------------------------------------------
type L = () => void;
let introDone = false;
const introListeners = new Set<L>();

export const intro = {
  done() {
    introDone = true;
    introListeners.forEach((l) => l());
    window.dispatchEvent(new Event("intro:done"));
  },
  isDone: () => introDone,
  subscribe(l: L) {
    introListeners.add(l);
    return () => introListeners.delete(l);
  },
};

export function useIntroDone() {
  return useSyncExternalStore(intro.subscribe, intro.isDone, () => false);
}

// ---- opening film ------------------------------------------------------
// The hero reports when the film is actually playing; the preloader waits for
// it and can ask for sound (a click is what lets browsers play audio).
let filmPlaying = false;
const filmListeners = new Set<L>();
export const film = {
  playing() {
    if (filmPlaying) return;
    filmPlaying = true;
    filmListeners.forEach((l) => l());
  },
  isPlaying: () => filmPlaying,
  /** The film can't play (blocked or removed): stop anyone waiting for it. */
  failed() {
    film.playing();
  },
  subscribe(l: L) {
    filmListeners.add(l);
    return () => filmListeners.delete(l);
  },
  wantSound() {
    window.dispatchEvent(new Event("film:sound"));
  },
};

// ---- sound toggle -------------------------------------------------------
export function useSoundEnabled() {
  return useSyncExternalStore(sound.subscribe, sound.isEnabled, () => true);
}

export function useEngineEnabled() {
  return useSyncExternalStore(sound.subscribe, sound.isEngineEnabled, () => true);
}

// ---- reduced motion ------------------------------------------------------
export function useReducedMotion() {
  return useSyncExternalStore(
    (l) => {
      const m = window.matchMedia("(prefers-reduced-motion: reduce)");
      m.addEventListener("change", l);
      return () => m.removeEventListener("change", l);
    },
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false
  );
}

// ---- toast ---------------------------------------------------------------
type Toast = { id: number; title: string; body?: string };
let toasts: Toast[] = [];
const toastListeners = new Set<L>();
export const toast = {
  show(title: string, body?: string) {
    const t = { id: Date.now() + Math.random(), title, body };
    toasts = [...toasts, t];
    toastListeners.forEach((l) => l());
    setTimeout(() => {
      toasts = toasts.filter((x) => x.id !== t.id);
      toastListeners.forEach((l) => l());
    }, 3800);
  },
  subscribe(l: L) {
    toastListeners.add(l);
    return () => toastListeners.delete(l);
  },
  get: () => toasts,
};
const empty: Toast[] = [];
export function useToasts() {
  return useSyncExternalStore(toast.subscribe, toast.get, () => empty);
}

/** True while the given section occupies a good chunk of the viewport. */
export function useSectionInView(id: string, threshold = 0.25) {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = document.getElementById(id);
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold });
    io.observe(el);
    return () => io.disconnect();
  }, [id, threshold]);
  return inView;
}
