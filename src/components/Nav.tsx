"use client";

import { useEffect, useState } from "react";
import { nav, profile } from "@/data/profile";
import { useEngineEnabled, useSoundEnabled } from "@/lib/hooks";
import { sound } from "@/lib/sound";
import { pitTo } from "./Extras";

export function Nav() {
  const [progress, setProgress] = useState(0);
  const [active, setActive] = useState<string>("");
  const [open, setOpen] = useState(false);
  const soundOn = useSoundEnabled();
  const engineOn = useEngineEnabled();

  useEffect(() => {
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(max > 0 ? window.scrollY / max : 0);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => e.isIntersecting && setActive(e.target.id));
      },
      { rootMargin: "-45% 0px -50% 0px" }
    );
    nav.forEach((n) => {
      const el = document.getElementById(n.id);
      if (el) io.observe(el);
    });
    return () => {
      window.removeEventListener("scroll", onScroll);
      io.disconnect();
    };
  }, []);

  const lap = Math.min(100, progress * 100);

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-line bg-paper/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 md:px-8">
        <a href="#top" className="group flex items-center gap-2.5" aria-label="Back to top">
          <span className="grid h-9 w-9 place-items-center rounded-md bg-carbon font-mono text-sm font-bold text-paper transition group-hover:bg-rosso">
            {profile.number}
          </span>
          <span className="text-lg font-black uppercase tracking-tight">
            Eahiya<span className="text-rosso">.</span>
          </span>
        </a>

        <nav className="hidden items-center gap-0.5 xl:flex" aria-label="Sections">
          {nav.map((n) => (
            <a
              key={n.id}
              href={`#${n.id}`}
              onClick={(e) => {
                e.preventDefault();
                pitTo(n.id);
              }}
              className={`rounded-md px-2.5 py-2 text-sm font-semibold uppercase tracking-wide transition ${
                active === n.id ? "bg-carbon text-paper" : "text-ink-muted hover:text-ink"
              }`}
            >
              {n.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <span className="hidden font-mono text-xs text-ink-muted 2xl:inline tabular">
            {nav.find((n) => n.id === active)?.turn ?? "GRID"} · {Math.round(lap)}%
          </span>
          <div className="hidden items-center gap-1 rounded-md border border-line p-1 md:flex" role="group" aria-label="Sound">
            <button
              onClick={() => {
                sound.unlock();
                sound.setEngineEnabled(!engineOn);
              }}
              aria-pressed={engineOn}
              title={engineOn ? "Turn the engine sound off" : "Turn the engine sound on"}
              className={`flex items-center gap-1.5 rounded px-2 py-1 font-mono text-[11px] font-bold uppercase tracking-wider transition ${
                engineOn && soundOn ? "bg-carbon text-paper" : "text-ink-muted hover:text-ink"
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${engineOn && soundOn ? "bg-green" : "bg-ink-faint"}`} />
              Engine {engineOn ? "on" : "off"}
            </button>
            <button
              onClick={() => {
                sound.unlock();
                sound.setEnabled(!soundOn);
              }}
              aria-pressed={!soundOn}
              aria-label={soundOn ? "Mute all sound" : "Unmute sound"}
              title={soundOn ? "Mute all sound" : "Unmute sound"}
              className="grid h-6 w-7 place-items-center rounded text-sm hover:bg-paper-3"
            >
              <span aria-hidden>{soundOn ? "🔊" : "🔇"}</span>
            </button>
          </div>
          <a
            href={profile.resume}
            download
            className="hidden rounded-md bg-rosso px-4 py-2 text-sm font-bold uppercase tracking-wide text-paper transition hover:bg-rosso-deep sm:inline-block"
          >
            Resume ↓
          </a>
          <button
            className="grid h-10 w-10 place-items-center rounded-md border border-line md:hidden"
            onClick={() => {
              sound.unlock();
              sound.setEnabled(!soundOn);
            }}
            aria-label={soundOn ? "Mute sound" : "Unmute sound"}
            aria-pressed={soundOn}
          >
            <span aria-hidden>{soundOn ? "🔊" : "🔇"}</span>
          </button>
          <button
            className="grid h-10 w-10 place-items-center rounded-md border border-line xl:hidden"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-label="Menu"
          >
            <span className="font-mono text-lg leading-none">{open ? "×" : "≡"}</span>
          </button>
        </div>
      </div>

      {/* Lap progress — sector-coloured */}
      <div className="h-[3px] w-full bg-paper-3">
        <div
          className="h-full bg-rosso transition-[width] duration-150"
          style={{ width: `${lap}%` }}
        />
      </div>

      {open && (
        <nav className="border-t border-line bg-paper px-4 py-3 xl:hidden" aria-label="Mobile sections">
          {nav.map((n) => (
            <a
              key={n.id}
              href={`#${n.id}`}
              onClick={(e) => {
                e.preventDefault();
                setOpen(false);
                pitTo(n.id);
              }}
              className="flex items-center justify-between border-b border-line py-3 text-base font-semibold uppercase last:border-0"
            >
              {n.label}
              <span className="font-mono text-xs text-ink-muted">{n.turn}</span>
            </a>
          ))}
          <button
            onClick={() => {
              sound.unlock();
              sound.setEngineEnabled(!engineOn);
            }}
            aria-pressed={engineOn}
            className="flex w-full items-center justify-between border-b border-line py-3 text-base font-semibold uppercase"
          >
            Engine sound
            <span className={`rounded px-2 py-0.5 font-mono text-xs ${engineOn ? "bg-carbon text-paper" : "bg-paper-3 text-ink-muted"}`}>
              {engineOn ? "On" : "Off"}
            </span>
          </button>
          <a
            href={profile.resume}
            download
            className="mt-3 block rounded-md bg-rosso px-4 py-3 text-center font-bold uppercase text-paper"
          >
            Download Resume
          </a>
        </nav>
      )}
    </header>
  );
}
