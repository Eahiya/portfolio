"use client";

// Tiny synthesized sound engine — no audio files. Everything is generated with
// the Web Audio API, so it adds zero bytes to the download.
// Browsers only allow audio after a user gesture; `unlock()` is called on the
// first click/keypress (the intro "Start engine" button does it explicitly).

const KEY = "eahiya-sound";
const ENGINE_KEY = "eahiya-engine";
type Listener = () => void;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let engine: { o1: OscillatorNode; o2: OscillatorNode; gain: GainNode; filter: BiquadFilterNode } | null = null;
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
    if (!v && engine && ctx) engine.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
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

  /** Lights-out launch: a fast rev sweep with noise. */
  launch() {
    if (!ctx || !master || !enabled || !engineOn) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    o.type = "sawtooth";
    o2.type = "square";
    f.type = "lowpass";
    f.frequency.setValueAtTime(600, t);
    f.frequency.exponentialRampToValueAtTime(3200, t + 1.1);
    o.frequency.setValueAtTime(70, t);
    o.frequency.exponentialRampToValueAtTime(330, t + 1.0);
    o.frequency.exponentialRampToValueAtTime(180, t + 1.15);
    o.frequency.exponentialRampToValueAtTime(360, t + 1.9);
    o2.frequency.setValueAtTime(35, t);
    o2.frequency.exponentialRampToValueAtTime(165, t + 1.0);
    o2.frequency.exponentialRampToValueAtTime(90, t + 1.15);
    o2.frequency.exponentialRampToValueAtTime(180, t + 1.9);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.09, t + 0.05);
    g.gain.setValueAtTime(0.09, t + 1.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.3);
    o.connect(f);
    o2.connect(f);
    f.connect(g).connect(master);
    o.start(t);
    o2.start(t);
    o.stop(t + 2.4);
    o2.stop(t + 2.4);
  },

  /** Continuous engine note. level 0..1 (0 = silent). */
  engine(level: number) {
    if (!ctx || !master) return;
    if (!engine) {
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      o1.type = "sawtooth";
      o2.type = "square";
      filter.type = "lowpass";
      filter.frequency.value = 900;
      gain.gain.value = 0;
      o1.connect(filter);
      o2.connect(filter);
      filter.connect(gain).connect(master);
      o1.start();
      o2.start();
      engine = { o1, o2, gain, filter };
    }
    const t = ctx.currentTime;
    const l = Math.max(0, Math.min(1, level));
    const f = 55 + l * 260;
    engine.o1.frequency.setTargetAtTime(f, t, 0.06);
    engine.o2.frequency.setTargetAtTime(f / 2, t, 0.06);
    engine.filter.frequency.setTargetAtTime(500 + l * 2600, t, 0.08);
    engine.gain.gain.setTargetAtTime(enabled && engineOn ? (l < 0.02 ? 0 : 0.012 + l * 0.045) : 0, t, 0.12);
  },
};
