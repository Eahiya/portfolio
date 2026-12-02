"use client";

// Tiny synthesized sound engine — no audio files. Everything is generated with
// the Web Audio API, so it adds zero bytes to the download.
// Browsers only allow audio after a user gesture; `unlock()` is called on the
// first click/keypress (the intro "Start engine" button does it explicitly).

import { createEngine } from "./engine-audio";

const KEY = "eahiya-sound";
const ENGINE_KEY = "eahiya-engine";
type Listener = () => void;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let engine: ReturnType<typeof createEngine> | null = null;
let enabled = true;
let engineOn = true;
let loaded = false;
const listeners = new Set<Listener>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const v = localStorage.getItem(KEY);
    if (v === "off") enabled = false;
    if (localStorage.getItem(ENGINE_KEY) === "off") engineOn = false;
  } catch {}
}

function getEngine() {
  if (!ctx || !master) return null;
  if (!engine) {
    engine = createEngine(ctx, master);
    engine.setAudible(engineOn);
  }
  return engine;
}

function emit() {
  listeners.forEach((l) => l());
}

export const sound = {
  subscribe(l: Listener) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  isEnabled() {
    load();
    return enabled;
  },
  /** Engine note on/off, independent of the other sounds (beeps, radio). */
  isEngineEnabled() {
    load();
    return engineOn;
  },
  setEngineEnabled(v: boolean) {
    load();
    engineOn = v;
    try {
      localStorage.setItem(ENGINE_KEY, v ? "on" : "off");
    } catch {}
    engine?.setAudible(v);
    emit();
  },
  isUnlocked() {
    return !!ctx && ctx.state === "running";
  },
  setEnabled(v: boolean) {
    load();
    enabled = v;
    try {
      localStorage.setItem(KEY, v ? "on" : "off");
    } catch {}
    if (master && ctx) master.gain.setTargetAtTime(v ? 0.9 : 0, ctx.currentTime, 0.05);
    if (v) sound.unlock();
    emit();
  },
  unlock() {
    load();
    if (typeof window === "undefined") return;
    try {
      if (!ctx) {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = enabled ? 0.9 : 0;
        master.connect(ctx.destination);
      }
      if (ctx.state === "suspended") void ctx.resume();
      emit();
    } catch {}
  },

  /** Short tone — used for start lights and radio beeps. */
  beep(freq = 880, dur = 0.12, type: OscillatorType = "sine", vol = 0.12) {
    if (!ctx || !master || !enabled) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + dur + 0.05);
  },

  /** UI tick. */
  tick() {
    sound.beep(1800, 0.03, "square", 0.025);
  },

  /** Two-tone team-radio chirp. */
  radio() {
    sound.beep(1250, 0.06, "square", 0.04);
    setTimeout(() => sound.beep(950, 0.08, "square", 0.04), 70);
  },

  /** Lights-out launch: revs on the grid, launch and two upshifts. */
  launch() {
    if (!ctx || !master || !enabled || !engineOn) return;
    getEngine()?.launch();
  },

  /**
   * Continuous engine. level = speed / 340 km/h (0 = silent).
   * throttle 0..1 drives tone, exhaust noise and overrun crackle.
   */
  engine(level: number, throttle?: number) {
    if (!ctx || !master) return;
    if (!engineOn && !engine) return;
    getEngine()?.update(Math.max(0, level) * 340, throttle);
  },

  /** Tyres sliding / running wide into the run-off. */
  skid(dur = 0.7) {
    if (!ctx || !master || !enabled) return;
    const t = ctx.currentTime;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 6;
    bp.frequency.setValueAtTime(1500, t);
    bp.frequency.linearRampToValueAtTime(900, t + dur);
    const rumble = ctx.createBiquadFilter();
    rumble.type = "lowpass";
    rumble.frequency.value = 260;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.09, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.25, t);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp).connect(g).connect(master);
    src.connect(rumble).connect(g2).connect(master);
    src.start(t);
  },
};
