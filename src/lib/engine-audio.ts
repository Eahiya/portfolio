// Synthesised Formula 1 engine (1.6 L turbo V6, 4-stroke). No samples.
//
// What makes it sound like an F1 car rather than a buzzing oscillator:
// - Pitch follows real rpm. A V6 fires 3 times per crank turn, so 12,000 rpm
//   is a 600 Hz firing note. Speed maps to rpm through an 8-speed gearbox, so
//   the note climbs, drops at each upshift and climbs again.
// - The waveform is a custom harmonic stack built on half the firing rate
//   (strong even harmonics, weaker odd "half orders"), slightly detuned against
//   a second copy, amplitude-modulated at crank rate and driven into soft
//   clipping. That gives the rasp.
// - Exhaust noise tracks the firing note. A quiet turbo whistle rises with rpm.
// - Upshifts cut ignition for ~30 ms with a crack. Downshifts blip the revs.
//   Lifting off at high rpm gives overrun crackle.

import { GEAR_TOPS } from "./telemetry";

const IDLE = 4200;
const LIMIT = 12500;
const SHIFT = 12000;

export function createEngine(ctx: AudioContext, out: AudioNode) {
  // ---- harmonic waveform (fundamental = half the firing rate)
  const H = 28;
  const real = new Float32Array(H + 1);
  const imag = new Float32Array(H + 1);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let n = 1; n <= H; n++) {
    let a = (n % 2 === 0 ? 1 : 0.34) / Math.pow(n, 0.7);
    if (n === 2) a *= 1.6;
    if (n === 4) a *= 1.2;
    if (n === 6 || n === 8) a *= 1.1;
    const ph = rnd() * Math.PI * 2;
    real[n] = a * Math.cos(ph);
    imag[n] = a * Math.sin(ph);
  }
  const wave = ctx.createPeriodicWave(real, imag);

  const osc = (detune: number) => {
    const o = ctx.createOscillator();
    o.setPeriodicWave(wave);
    o.detune.value = detune;
    o.frequency.value = (IDLE / 60) * 1.5;
    return o;
  };
  const o1 = osc(0);
  const o2 = osc(13);
  const g1 = ctx.createGain();
  g1.gain.value = 0.62;
  const g2 = ctx.createGain();
  g2.gain.value = 0.38;

  // crank-rate amplitude modulation: uneven combustion, adds grit
  const am = ctx.createGain();
  am.gain.value = 1;
  const amOsc = ctx.createOscillator();
  amOsc.frequency.value = IDLE / 60;
  const amDepth = ctx.createGain();
  amDepth.gain.value = 0.2;
  amOsc.connect(amDepth).connect(am.gain);

  // soft clipping
  const drive = ctx.createGain();
  drive.gain.value = 1.6;
  const shaper = ctx.createWaveShaper();
  const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    curve[i] = Math.tanh(2.6 * x) / Math.tanh(2.6);
  }
  shaper.curve = curve;
  shaper.oversample = "4x";

  // exhaust noise, band-passed around the firing note
  const noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const nd = noiseBuf.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuf;
  noise.loop = true;
  const noiseBp = ctx.createBiquadFilter();
  noiseBp.type = "bandpass";
  noiseBp.Q.value = 1.1;
  const noiseG = ctx.createGain();
  noiseG.gain.value = 0;

  // tone shaping
  const tone = ctx.createBiquadFilter();
  tone.type = "lowpass";
  tone.Q.value = 0.8;
  tone.frequency.value = 1200;
  const presence = ctx.createBiquadFilter();
  presence.type = "peaking";
  presence.frequency.value = 2600;
  presence.Q.value = 0.9;
  presence.gain.value = 5;
  const hp = ctx.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 85;

  // turbo whistle
  const turbo = ctx.createOscillator();
  turbo.type = "sine";
  const turboG = ctx.createGain();
  turboG.gain.value = 0;

  // ignition cut on shifts (separate node so per-frame updates don't fight it)
  const cut = ctx.createGain();
  cut.gain.value = 1;
  const level = ctx.createGain();
  level.gain.value = 0;

  o1.connect(g1).connect(am);
  o2.connect(g2).connect(am);
  am.connect(drive).connect(shaper).connect(tone);
  noise.connect(noiseBp).connect(noiseG).connect(tone);
  tone.connect(presence).connect(hp).connect(cut);
  turbo.connect(turboG).connect(cut);
  cut.connect(level).connect(out);
  [o1, o2, amOsc, noise, turbo].forEach((n) => n.start());

  // ---- one-shot pops / cracks (shifts and overrun)
  // never more than a handful of pops per second, whatever the input does
  let popTimes: number[] = [];
  const pop = (t: number, vol = 0.5) => {
    popTimes = popTimes.filter((x) => x > t - 1);
    if (popTimes.length >= 7) return;
    popTimes.push(t);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 700 + Math.random() * 1100;
    bp.Q.value = 1.4;
    const g = ctx.createGain();
    const dur = 0.012 + Math.random() * 0.025;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol * 0.18, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp).connect(g).connect(out);
    src.start(t, Math.random() * 1.5, dur + 0.02);
    // low thump under the crack
    const th = ctx.createOscillator();
    th.frequency.setValueAtTime(110, t);
    th.frequency.exponentialRampToValueAtTime(45, t + 0.05);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(vol * 0.06, t);
    tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    th.connect(tg).connect(out);
    th.start(t);
    th.stop(t + 0.08);
  };

  // ---- state
  let gear = 1;
  let rpm = IDLE;
  let thr = 0;
  let sth = 0; // throttle smoothed over ~0.12 s: noisy input must not flip the effects
  let onFor = 0; // how long the throttle has been held
  let lastShift = -1;
  let lastCrackle = -10;
  let lastBurble = -10;
  let lastT = ctx.currentTime;
  let audible = true;
  let lockUntil = 0;

  /** Apply rpm / throttle to the synth. `on` = 0 fades the engine out. */
  function set(r: number, throttle: number, on: number, fast = false) {
    const now = ctx.currentTime;
    rpm = r;
    const rf = Math.max(0, Math.min(1, (r - IDLE) / (LIMIT - IDLE)));
    const firing = (r / 60) * 3;
    const tau = fast ? 0.01 : 0.035;
    o1.frequency.setTargetAtTime(firing / 2, now, tau);
    o2.frequency.setTargetAtTime(firing / 2, now, tau);
    amOsc.frequency.setTargetAtTime(r / 60, now, tau);
    noiseBp.frequency.setTargetAtTime(firing * 2, now, tau);
    turbo.frequency.setTargetAtTime(1900 + rf * 2900, now, 0.15);
    thr += (throttle - thr) * 0.35;
    tone.frequency.setTargetAtTime(800 + thr * 4200 + rf * 2600, now, 0.05);
    drive.gain.setTargetAtTime(1.1 + thr * 1.2, now, 0.05);
    noiseG.gain.setTargetAtTime(0.04 + thr * 0.22, now, 0.05);
    turboG.gain.setTargetAtTime(thr * rf * 0.008, now, 0.1);
    const vol = audible ? on * (0.024 + thr * 0.03 + rf * 0.022) : 0;
    level.gain.setTargetAtTime(vol, now, on ? 0.06 : 0.25);
  }

  function shiftUp(t: number) {
    cut.gain.cancelScheduledValues(t);
    cut.gain.setValueAtTime(1, t);
    cut.gain.linearRampToValueAtTime(0.25, t + 0.012);
    cut.gain.linearRampToValueAtTime(1, t + 0.045);
    pop(t + 0.008, 0.8);
  }
  function blip(t: number) {
    for (const o of [o1, o2]) {
      o.detune.cancelScheduledValues(t);
      const base = o === o2 ? 13 : 0;
      o.detune.setValueAtTime(base, t);
      o.detune.linearRampToValueAtTime(base + 260, t + 0.04);
      o.detune.linearRampToValueAtTime(base, t + 0.14);
    }
    pop(t + 0.05, 0.5);
  }
  function crackle(t: number, n: number) {
    for (let i = 0; i < n; i++) pop(t + 0.03 + Math.random() * 0.5, 0.25 + Math.random() * 0.5);
  }

  return {
    /** kmh: road speed. throttle: 0..1 (optional; guessed if omitted). */
    update(kmh: number, throttle?: number) {
      const now = ctx.currentTime;
      if (now < lockUntil) return;
      const dt = Math.max(0.001, now - lastT);
      lastT = now;
      const th = throttle ?? 0.6;
      const wasOn = sth > 0.6 && onFor > 0.5;
      sth += (th - sth) * (1 - Math.exp(-dt / 0.12));
      onFor = sth > 0.6 ? onFor + dt : 0;

      // gears: one change at a time, at least 0.3 s apart (no hunting), unless the revs are out of range
      if (kmh < 2) gear = 1;
      let up = false,
        down = false;
      const canShift = now - lastShift > 0.3;
      if (gear < 8 && kmh > GEAR_TOPS[gear] && (canShift || kmh > GEAR_TOPS[gear] * 1.04)) {
        gear++;
        up = true;
      } else if (gear > 1 && kmh < GEAR_TOPS[gear - 1] * 0.86 && (canShift || kmh < GEAR_TOPS[gear - 1] * 0.6)) {
        gear--;
        down = true;
      }
      if (up || down) lastShift = now;
      const r = Math.max(IDLE, Math.min(LIMIT, (SHIFT * kmh) / GEAR_TOPS[gear]));
      if (up && sth > 0.5) shiftUp(now);
      if (down && sth < 0.4) blip(now);
      // overrun crackle only after a real lift at high revs; the odd burble after that
      if (wasOn && sth < 0.3 && r > 7500 && now - lastCrackle > 1.5) {
        crackle(now, 3 + Math.floor(Math.random() * 3));
        lastCrackle = now;
      } else if (sth < 0.2 && r > 6500 && now - lastBurble > 0.4 && Math.random() < dt * 1.5) {
        pop(now, 0.25);
        lastBurble = now;
      }
      set(r, sth, kmh < 4 ? 0 : 1, up);
    },
    /** Grid start: blip at the limiter, launch, two upshifts, lift. */
    launch() {
      const t0 = ctx.currentTime;
      lockUntil = t0 + 3.1;
      const steps: [number, number, number][] = []; // [time, rpm, throttle]
      for (let t = 0; t < 0.6; t += 0.03) steps.push([t, 9800 + Math.sin(t * 40) * 900 + Math.random() * 300, 1]);
      const pull = (from: number, start: number, dur: number) => {
        for (let t = 0; t <= dur; t += 0.03) steps.push([from + t, start + (SHIFT - start) * Math.pow(t / dur, 0.8), 1]);
      };
      pull(0.6, 7600, 0.62);
      pull(1.25, 9300, 0.6);
      pull(1.88, 9700, 0.55);
      for (let t = 2.45; t < 3.1; t += 0.03) steps.push([t, SHIFT - (t - 2.45) * 5200, 0]);
      let i = 0;
      let lastRpm = 0;
      const tick = () => {
        const el = ctx.currentTime - t0;
        while (i < steps.length && steps[i][0] <= el) {
          const [, r, th] = steps[i++];
          if (lastRpm && r < lastRpm - 1500 && th > 0) shiftUp(ctx.currentTime);
          if (th === 0 && thr > 0.6) crackle(ctx.currentTime, 6);
          lastRpm = r;
          set(r, th, 1, true);
        }
        if (i < steps.length) setTimeout(tick, 15);
        else {
          set(IDLE, 0, 0);
          gear = 1;
        }
      };
      tick();
    },
    setAudible(v: boolean) {
      audible = v;
      if (!v) level.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    },
    get rpm() {
      return rpm;
    },
  };
}
