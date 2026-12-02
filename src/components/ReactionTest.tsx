"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Phase = "idle" | "lighting" | "waiting" | "go" | "done" | "jump";

const KEY = "eahiya-reaction-best";

export function ReactionTest() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [lit, setLit] = useState(0);
  const [ms, setMs] = useState<number | null>(null);
  const [best, setBest] = useState<number | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const goAt = useRef(0);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      try {
        const v = localStorage.getItem(KEY);
        if (v) setBest(+v);
      } catch {}
    });
    const pending = timers.current;
    return () => {
      cancelAnimationFrame(raf);
      pending.forEach(clearTimeout);
    };
  }, []);

  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current.length = 0;
  };

  const start = useCallback(() => {
    clear();
    setMs(null);
    setLit(0);
    setPhase("lighting");
    for (let i = 1; i <= 5; i++) timers.current.push(setTimeout(() => setLit(i), i * 700));
    const hold = 5 * 700 + 300 + Math.random() * 2500;
    timers.current.push(setTimeout(() => setPhase("waiting"), 5 * 700));
    timers.current.push(
      setTimeout(() => {
        setLit(0);
        setPhase("go");
        goAt.current = performance.now();
      }, hold)
    );
  }, []);

  const press = useCallback(() => {
    if (phase === "idle" || phase === "done" || phase === "jump") return start();
    if (phase === "lighting" || phase === "waiting") {
      clear();
      setLit(0);
      setPhase("jump");
      return;
    }
    if (phase === "go") {
      const r = Math.round(performance.now() - goAt.current);
      setMs(r);
      setPhase("done");
      if (!best || r < best) {
        setBest(r);
        try {
          localStorage.setItem(KEY, String(r));
        } catch {}
      }
    }
  }, [phase, start, best]);

  const message: Record<Phase, string> = {
    idle: "Click or tap the panel to start",
    lighting: "Wait for it…",
    waiting: "Wait for it…",
    go: "GO!",
    done: ms! < 200 ? "Pole-position reflexes." : ms! < 300 ? "Clean getaway." : "Bogged down. Again?",
    jump: "Jump start! 5-second penalty. Tap to retry.",
  };

  return (
    <button
      onClick={press}
      onKeyDown={(e) => {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          press();
        }
      }}
      className="flex-1 rounded-xl border border-line-carbon bg-carbon-2/60 p-5 text-left transition hover:border-rosso focus-visible:outline-2 focus-visible:outline-rosso"
    >
      <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.16em] text-on-carbon-muted">
        <span>Bonus · Reaction start</span>
        <span className="tabular">Best {best ? `${best} ms` : "—"}</span>
      </div>
      <div className="mt-4 flex justify-center gap-2" aria-hidden>
        {[1, 2, 3, 4, 5].map((i) => (
          <span
            key={i}
            className="h-7 w-7 rounded-full transition-all duration-75"
            style={{
              background: lit >= i ? "var(--rosso)" : "var(--carbon-3)",
              boxShadow: lit >= i ? "0 0 16px 2px rgba(212,0,0,0.7)" : "none",
            }}
          />
        ))}
      </div>
      <div className="mt-4 text-center">
        <div className={`font-mono text-3xl font-bold tabular ${phase === "jump" ? "text-rosso" : "text-paper"}`}>
          {phase === "done" ? `${ms} ms` : phase === "go" ? "GO" : phase === "jump" ? "JUMP" : "— — —"}
        </div>
        <div className="mt-1 text-sm text-on-carbon-muted" aria-live="polite">
          {message[phase]}
        </div>
      </div>
    </button>
  );
}
