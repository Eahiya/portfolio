// A small, deterministic race-strategy model for the interactive Strategy Lab.
// Lap time = base + compound offset + degradation(age) + cliff - fuel burn.

export type Compound = "S" | "M" | "H";

export const COMPOUNDS: Record<
  Compound,
  { name: string; offset: number; deg: number; cliff: number; color: string }
> = {
  S: { name: "Soft", offset: 0, deg: 0.085, cliff: 16, color: "#d40000" },
  M: { name: "Medium", offset: 0.55, deg: 0.05, cliff: 28, color: "#e8b100" },
  H: { name: "Hard", offset: 1.05, deg: 0.03, cliff: 42, color: "#8f8f98" },
};

export const RACE_LAPS = 52;
export const BASE_LAP = 91.4;
export const PIT_LOSS = 21.5;
const FUEL_GAIN = 0.032; // s per lap lighter

export type Strategy = { stints: { compound: Compound; laps: number }[] };

export function lapTime(lap: number, compound: Compound, age: number) {
  const c = COMPOUNDS[compound];
  const cliff = age > c.cliff ? 0.22 * Math.pow(age - c.cliff, 1.35) : 0;
  return BASE_LAP + c.offset + c.deg * age + cliff - FUEL_GAIN * lap;
}

export function simulate(s: Strategy) {
  const laps: { lap: number; time: number; compound: Compound; pit: boolean }[] = [];
  let lap = 1;
  let total = 0;
  s.stints.forEach((stint, i) => {
    for (let age = 0; age < stint.laps; age++) {
      let t = lapTime(lap, stint.compound, age);
      const pit = i > 0 && age === 0;
      if (pit) t += PIT_LOSS;
      total += t;
      laps.push({ lap, time: t, compound: stint.compound, pit });
      lap++;
    }
  });
  return { laps, total };
}

// Rules: must use at least two different compounds. Search 1- and 2-stop plans.
export function optimal() {
  const cs: Compound[] = ["S", "M", "H"];
  let best: { strategy: Strategy; total: number } | null = null;
  const consider = (strategy: Strategy) => {
    const set = new Set(strategy.stints.map((x) => x.compound));
    if (set.size < 2) return;
    const { total } = simulate(strategy);
    if (!best || total < best.total) best = { strategy, total };
  };
  for (const a of cs)
    for (const b of cs)
      for (let p = 5; p <= RACE_LAPS - 5; p++)
        consider({ stints: [{ compound: a, laps: p }, { compound: b, laps: RACE_LAPS - p }] });
  for (const a of cs)
    for (const b of cs)
      for (const c of cs)
        for (let p1 = 5; p1 <= RACE_LAPS - 10; p1++)
          for (let p2 = p1 + 5; p2 <= RACE_LAPS - 5; p2++)
            consider({
              stints: [
                { compound: a, laps: p1 },
                { compound: b, laps: p2 - p1 },
                { compound: c, laps: RACE_LAPS - p2 },
              ],
            });
  return best as unknown as { strategy: Strategy; total: number };
}

export function fmtRace(sec: number) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${h}:${String(m).padStart(2, "0")}:${s.toFixed(3).padStart(6, "0")}`;
}
