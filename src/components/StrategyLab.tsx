"use client";

import { useMemo, useState } from "react";
import {
  COMPOUNDS,
  RACE_LAPS,
  PIT_LOSS,
  fmtRace,
  optimal,
  simulate,
  type Compound,
  type Strategy,
} from "@/lib/strategy";
import { ReactionTest } from "./ReactionTest";
import { Reveal, SectionHeader } from "./ui";

const CW = 1000;
const CH = 260;

function CompoundPicker({
  value,
  onChange,
  label,
}: {
  value: Compound;
  onChange: (c: Compound) => void;
  label: string;
}) {
  return (
    <div>
      <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-on-carbon-muted">{label}</div>
      <div className="mt-1.5 flex gap-1.5">
        {(Object.keys(COMPOUNDS) as Compound[]).map((c) => (
          <button
            key={c}
            onClick={() => onChange(c)}
            aria-pressed={value === c}
            className={`grid h-10 w-10 place-items-center rounded-full border-[3px] font-mono text-sm font-bold transition ${
              value === c ? "bg-paper text-carbon" : "bg-carbon text-on-carbon-muted hover:text-paper"
            }`}
            style={{ borderColor: COMPOUNDS[c].color }}
            title={COMPOUNDS[c].name}
          >
            {c}
          </button>
        ))}
      </div>
    </div>
  );
}

function radio(delta: number, legal: boolean) {
  if (!legal) return "Box, box… actually no. Two compounds are mandatory — that's a DSQ.";
  if (delta < 0.05) return "P1! You matched the strategist. Mega, mega job.";
  if (delta < 3) return "Good race. Just a couple of seconds on the table — so close.";
  if (delta < 10) return "Solid points, but the undercut was there. Check the pit window.";
  if (delta < 25) return "We lost a lot of time on old tyres. Look at the cliff.";
  return "Copy. We will analyse the data… there's a lot to analyse.";
}

export function StrategyLab() {
  const [stops, setStops] = useState<1 | 2>(1);
  const [c, setC] = useState<Compound[]>(["S", "H", "M"]);
  const [pit1, setPit1] = useState(14);
  const [pit2, setPit2] = useState(34);
  const [reveal, setReveal] = useState(false);

  const strategy: Strategy = useMemo(() => {
    if (stops === 1)
      return {
        stints: [
          { compound: c[0], laps: pit1 },
          { compound: c[1], laps: RACE_LAPS - pit1 },
        ],
      };
    const p2 = Math.max(pit1 + 3, pit2);
    return {
      stints: [
        { compound: c[0], laps: pit1 },
        { compound: c[1], laps: p2 - pit1 },
        { compound: c[2], laps: RACE_LAPS - p2 },
      ],
    };
  }, [stops, c, pit1, pit2]);

  const mine = useMemo(() => simulate(strategy), [strategy]);
  const best = useMemo(() => optimal(), []);
  const bestRun = useMemo(() => simulate(best.strategy), [best]);
  const legal = new Set(strategy.stints.map((s) => s.compound)).size >= 2;
  const delta = mine.total - best.total;

  // chart scales (pit laps clipped; marked separately)
  const all = [...mine.laps, ...(reveal ? bestRun.laps : [])].filter((l) => !l.pit).map((l) => l.time);
  const yMin = Math.floor(Math.min(...all) - 0.3);
  const yMax = Math.min(Math.ceil(Math.max(...all) + 0.3), yMin + 12);
  const sx = (lap: number) => ((lap - 1) / (RACE_LAPS - 1)) * CW;
  const sy = (t: number) => CH - ((Math.min(t, yMax) - yMin) / (yMax - yMin)) * CH;

  const segs = (laps: typeof mine.laps) => {
    const out: { d: string; color: string }[] = [];
    let cur: { d: string; color: string } | null = null;
    laps.forEach((l) => {
      if (l.pit || !cur) {
        cur = { d: `M${sx(l.lap)},${sy(l.pit ? l.time - PIT_LOSS : l.time)}`, color: COMPOUNDS[l.compound].color };
        out.push(cur);
      } else cur.d += ` L${sx(l.lap)},${sy(l.time)}`;
    });
    return out;
  };

  const set = (k: number, v: Compound) => setC((arr) => arr.map((x, i) => (i === k ? v : x)));

  return (
    <section id="strategy" className="carbon py-24 md:py-32">
      <div className="mx-auto max-w-7xl px-4 md:px-8">
        <SectionHeader
          onCarbon
          sector="S3"
          index="07"
          kicker="Interactive"
          title="Beat the strategist."
          intro={`You're on the pit wall. ${RACE_LAPS} laps, ${PIT_LOSS}s pit loss, two compounds mandatory. Pick your tyres and pit windows, then see how close you get to the optimiser's plan.`}
        />

        <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
          <Reveal>
            <div className="rounded-xl border border-line-carbon bg-carbon-2/60 p-5">
              {/* Controls */}
              <div className="flex flex-wrap items-end gap-6">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-on-carbon-muted">Stops</div>
                  <div className="mt-1.5 flex overflow-hidden rounded-md border border-line-carbon">
                    {[1, 2].map((n) => (
                      <button
                        key={n}
                        onClick={() => setStops(n as 1 | 2)}
                        className={`px-4 py-2 font-mono text-sm font-bold ${
                          stops === n ? "bg-paper text-carbon" : "text-on-carbon-muted hover:text-paper"
                        }`}
                      >
                        {n}-stop
                      </button>
                    ))}
                  </div>
                </div>
                <CompoundPicker label="Stint 1" value={c[0]} onChange={(v) => set(0, v)} />
                <CompoundPicker label="Stint 2" value={c[1]} onChange={(v) => set(1, v)} />
                {stops === 2 && <CompoundPicker label="Stint 3" value={c[2]} onChange={(v) => set(2, v)} />}
              </div>

              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <label className="block">
                  <span className="flex justify-between font-mono text-[10px] uppercase tracking-[0.16em] text-on-carbon-muted">
                    Pit stop 1 <span className="text-paper tabular">Lap {pit1}</span>
                  </span>
                  <input
                    type="range"
                    min={3}
                    max={stops === 1 ? RACE_LAPS - 3 : RACE_LAPS - 8}
                    value={pit1}
                    onChange={(e) => {
                      const v = +e.target.value;
                      setPit1(v);
                      if (pit2 < v + 3) setPit2(v + 3);
                    }}
                    className="mt-2 w-full accent-[var(--rosso)]"
                  />
                </label>
                {stops === 2 && (
                  <label className="block">
                    <span className="flex justify-between font-mono text-[10px] uppercase tracking-[0.16em] text-on-carbon-muted">
                      Pit stop 2 <span className="text-paper tabular">Lap {Math.max(pit1 + 3, pit2)}</span>
                    </span>
                    <input
                      type="range"
                      min={pit1 + 3}
                      max={RACE_LAPS - 3}
                      value={Math.max(pit1 + 3, pit2)}
                      onChange={(e) => setPit2(+e.target.value)}
                      className="mt-2 w-full accent-[var(--rosso)]"
                    />
                  </label>
                )}
              </div>

              {/* Chart */}
              <div className="mt-6">
                <div className="flex justify-between font-mono text-[10px] uppercase tracking-[0.16em] text-on-carbon-muted">
                  <span>Lap time (s)</span>
                  <span className="flex gap-4">
                    <span>— yours</span>
                    {reveal && <span>- - - strategist</span>}
                  </span>
                </div>
                <svg viewBox={`-40 -10 ${CW + 50} ${CH + 40}`} className="mt-2 h-auto w-full" role="img" aria-label="Lap time chart">
                  {Array.from({ length: yMax - yMin + 1 }, (_, k) => yMin + k)
                    .filter((v, k, a) => a.length < 8 || k % 2 === 0)
                    .map((v) => (
                      <g key={v}>
                        <line x1={0} x2={CW} y1={sy(v)} y2={sy(v)} stroke="var(--line-on-carbon)" />
                        <text x={-8} y={sy(v) + 4} textAnchor="end" fontSize={14} fill="var(--on-carbon-muted)" className="font-mono">
                          {v}
                        </text>
                      </g>
                    ))}
                  {[1, 10, 20, 30, 40, 52].map((l) => (
                    <text key={l} x={sx(l)} y={CH + 24} textAnchor="middle" fontSize={14} fill="var(--on-carbon-muted)" className="font-mono">
                      L{l}
                    </text>
                  ))}
                  {reveal &&
                    segs(bestRun.laps).map((s, k) => (
                      <path key={`b${k}`} d={s.d} fill="none" stroke="var(--paper)" strokeOpacity={0.55} strokeWidth={2} strokeDasharray="6 6" />
                    ))}
                  {segs(mine.laps).map((s, k) => (
                    <path key={k} d={s.d} fill="none" stroke={s.color} strokeWidth={3.5} strokeLinejoin="round" />
                  ))}
                  {mine.laps
                    .filter((l) => l.pit)
                    .map((l) => (
                      <g key={l.lap}>
                        <line x1={sx(l.lap)} x2={sx(l.lap)} y1={0} y2={CH} stroke="var(--rosso)" strokeDasharray="3 4" />
                        <text x={sx(l.lap) + 6} y={14} fontSize={13} fill="var(--rosso)" className="font-mono">
                          PIT
                        </text>
                      </g>
                    ))}
                </svg>
              </div>
            </div>
          </Reveal>

          <Reveal delay={0.1}>
            <div className="flex h-full flex-col gap-6">
              <div className="rounded-xl border border-line-carbon bg-carbon-2/60 p-5">
                <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-on-carbon-muted">Your race time</div>
                <div className="mt-1 font-mono text-4xl font-bold text-paper tabular">{fmtRace(mine.total)}</div>
                <div className="mt-4 flex items-baseline justify-between border-t border-line-carbon pt-4">
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-on-carbon-muted">Gap to optimal</span>
                  <span className={`font-mono text-2xl font-bold tabular ${delta < 0.05 ? "text-green" : "text-rosso"}`}>
                    {legal ? `+${delta.toFixed(3)}s` : "DSQ"}
                  </span>
                </div>
                <p className="mt-4 rounded-md bg-carbon p-3 font-mono text-sm leading-relaxed text-paper">
                  <span className="text-rosso">RADIO ▸ </span>
                  {radio(delta, legal)}
                </p>
                <button
                  onClick={() => setReveal((r) => !r)}
                  className="mt-4 w-full rounded-md bg-rosso px-4 py-3 font-bold uppercase tracking-wide text-paper transition hover:bg-rosso-deep"
                >
                  {reveal ? "Hide strategist's plan" : "Reveal strategist's plan"}
                </button>
                {reveal && (
                  <p className="mt-3 font-mono text-xs text-on-carbon-muted">
                    Optimal:{" "}
                    {best.strategy.stints.map((s) => `${COMPOUNDS[s.compound].name} ×${s.laps}`).join(" → ")} ·{" "}
                    {fmtRace(best.total)}
                  </p>
                )}
              </div>
              <ReactionTest />
            </div>
          </Reveal>
        </div>
        <p className="mt-6 font-mono text-xs text-on-carbon-muted">
          ↳ Simplified model: linear degradation + a tyre-wear cliff + fuel burn. The optimiser brute-forces
          every legal 1- and 2-stop plan — a toy version of the idea behind my ML pit-strategy predictor.
        </p>
      </div>
    </section>
  );
}
