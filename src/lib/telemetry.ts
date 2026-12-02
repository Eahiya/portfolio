// Generates a fictional circuit and a physically-plausible lap of telemetry.
// Track geometry -> corner radii -> grip-limited corner speeds ->
// forward (traction) and backward (braking) passes -> speed, throttle, brake, gear.

type Segment =
  | { kind: "straight"; length: number }
  | { kind: "corner"; angle: number; radius: number; name: string };

// Fictional circuit "Circuito 13". Angles in degrees (+ left, - right). Sum = 360.
const LAYOUT: Segment[] = [
  { kind: "straight", length: 900 },
  { kind: "corner", angle: 95, radius: 28, name: "T1" },
  { kind: "straight", length: 260 },
  { kind: "corner", angle: -55, radius: 70, name: "T2" },
  { kind: "corner", angle: 60, radius: 90, name: "T3" },
  { kind: "straight", length: 520 },
  { kind: "corner", angle: 120, radius: 35, name: "T4" },
  { kind: "straight", length: 340 },
  { kind: "corner", angle: -40, radius: 160, name: "T5" },
  { kind: "corner", angle: 45, radius: 150, name: "T6" },
  { kind: "straight", length: 610 },
  { kind: "corner", angle: 150, radius: 22, name: "T7" },
  { kind: "straight", length: 280 },
  { kind: "corner", angle: -70, radius: 55, name: "T8" },
  { kind: "corner", angle: 105, radius: 45, name: "T9" },
  { kind: "straight", length: 380 },
];

export type Sample = {
  d: number; // distance (m)
  x: number;
  y: number;
  speed: number; // km/h
  throttle: number; // 0-100
  brake: number; // 0-100
  gear: number;
  t: number; // elapsed seconds
  limit: number; // grip-limited ceiling (km/h)
  corner?: string;
};

export type Lap = {
  samples: Sample[];
  length: number;
  lapTime: number;
  sectors: [number, number, number]; // sector times (s)
  sectorBounds: [number, number]; // distances where S2/S3 start
  corners: { name: string; d: number; x: number; y: number; minSpeed: number }[];
  topSpeed: number;
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
};

export const STEP = 5; // metres between samples
export const V_MAX = 340 / 3.6; // m/s
export const LAT_G = 4.2 * 9.81; // lateral grip (aero-heavy car)
export const ACC = 11; // m/s² traction-limited acceleration (simplified)
export const BRK = 42; // m/s² braking

/** Top speed (km/h) of each gear at the 12,000 rpm shift point. Index = gear. */
export const GEAR_TOPS = [0, 95, 135, 170, 205, 240, 275, 305, 350];

export function gearFor(kmh: number) {
  for (let g = 1; g < GEAR_TOPS.length - 1; g++) if (kmh <= GEAR_TOPS[g]) return g;
  return 8;
}

/** Engine rpm for a speed, for shift lights and the engine sound. */
export function rpmFor(kmh: number, gear = gearFor(kmh)) {
  return Math.max(4200, Math.min(12500, (12000 * kmh) / GEAR_TOPS[gear]));
}

let cached: Lap | null = null;

export function generateLap(): Lap {
  if (cached) return cached;

  // 1. Geometry
  const pts: { x: number; y: number; r: number; corner?: string }[] = [];
  let x = 0,
    y = 0,
    heading = 0;
  for (const seg of LAYOUT) {
    if (seg.kind === "straight") {
      const n = Math.round(seg.length / STEP);
      for (let i = 0; i < n; i++) {
        x += Math.cos(heading) * STEP;
        y += Math.sin(heading) * STEP;
        pts.push({ x, y, r: Infinity });
      }
    } else {
      const arc = (Math.abs(seg.angle) * Math.PI * seg.radius) / 180;
      const n = Math.max(2, Math.round(arc / STEP));
      const dh = ((seg.angle * Math.PI) / 180) / n;
      for (let i = 0; i < n; i++) {
        heading += dh;
        x += Math.cos(heading) * STEP;
        y += Math.sin(heading) * STEP;
        pts.push({ x, y, r: seg.radius, corner: seg.name });
      }
    }
  }

  // Close the loop: spread the end-point error linearly across the lap.
  const ex = pts[pts.length - 1].x,
    ey = pts[pts.length - 1].y;
  pts.forEach((p, i) => {
    const f = (i + 1) / pts.length;
    p.x -= ex * f;
    p.y -= ey * f;
  });

  // 2. Grip-limited speed ceiling
  const N = pts.length;
  const v = pts.map((p) => Math.min(V_MAX, Math.sqrt(LAT_G * p.r)));

  // 3. Forward pass (acceleration) and backward pass (braking), run twice for wrap-around
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 1; i < N * 2; i++) {
      const a = i % N,
        b = (i - 1) % N;
      // traction falls off with speed (drag)
      const accel = ACC * (1 - v[b] / (V_MAX * 1.05));
      v[a] = Math.min(v[a], Math.sqrt(v[b] ** 2 + 2 * Math.max(accel, 0.3) * STEP));
    }
    for (let i = N * 2 - 2; i >= 0; i--) {
      const a = i % N,
        b = (i + 1) % N;
      v[a] = Math.min(v[a], Math.sqrt(v[b] ** 2 + 2 * BRK * STEP));
    }
  }

  // 4. Channels
  let t = 0;
  const samples: Sample[] = pts.map((p, i) => {
    const next = v[(i + 1) % N];
    const dv = next - v[i];
    const ceiling = Math.min(V_MAX, Math.sqrt(LAT_G * p.r));
    let throttle: number, brake: number;
    if (dv < -0.4) {
      throttle = 0;
      brake = Math.min(100, (-dv / (BRK * STEP / Math.max(v[i], 1))) * 100);
    } else if (v[i] >= ceiling - 0.5 && p.r !== Infinity) {
      throttle = 45 + 35 * (v[i] / V_MAX);
      brake = 0;
    } else {
      throttle = 100;
      brake = 0;
    }
    if (i > 0) t += STEP / ((v[i] + v[i - 1]) / 2);
    const kmh = v[i] * 3.6;
    return {
      d: i * STEP,
      x: p.x,
      y: p.y,
      speed: kmh,
      throttle: Math.round(throttle),
      brake: Math.round(brake),
      gear: gearFor(kmh),
      t,
      limit: ceiling * 3.6,
      corner: p.corner,
    };
  });

  // 5. Summary
  const length = N * STEP;
  const s1 = Math.round(N * 0.33),
    s2 = Math.round(N * 0.68);
  const lapTime = samples[N - 1].t + STEP / v[0];
  const sectors: [number, number, number] = [
    samples[s1].t,
    samples[s2].t - samples[s1].t,
    lapTime - samples[s2].t,
  ];

  const corners: Lap["corners"] = [];
  for (const seg of LAYOUT) {
    if (seg.kind !== "corner") continue;
    const idx = samples.filter((s) => s.corner === seg.name);
    const apex = idx.reduce((m, s) => (s.speed < m.speed ? s : m), idx[0]);
    corners.push({ name: seg.name, d: apex.d, x: apex.x, y: apex.y, minSpeed: apex.speed });
  }

  const xs = samples.map((s) => s.x),
    ys = samples.map((s) => s.y);

  cached = {
    samples,
    length,
    lapTime,
    sectors,
    sectorBounds: [samples[s1].d, samples[s2].d],
    corners,
    topSpeed: Math.max(...samples.map((s) => s.speed)),
    bounds: {
      minX: Math.min(...xs),
      maxX: Math.max(...xs),
      minY: Math.min(...ys),
      maxY: Math.max(...ys),
    },
  };
  return cached;
}

export function formatLap(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, "0")}`;
}
