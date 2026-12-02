"use client";

import { useEffect, useState } from "react";
import { nav, profile } from "@/data/profile";

export function Nav() {
  const [progress, setProgress] = useState(0);
  const [active, setActive] = useState<string>("");
  const [open, setOpen] = useState(false);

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

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Sections">
          {nav.map((n) => (
            <a
              key={n.id}
              href={`#${n.id}`}
              className={`rounded-md px-3 py-2 text-sm font-semibold uppercase tracking-wide transition ${
                active === n.id ? "bg-carbon text-paper" : "text-ink-muted hover:text-ink"
              }`}
            >
              {n.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <span className="hidden font-mono text-xs text-ink-muted md:inline tabular">
            LAP {String(Math.max(1, Math.ceil(lap / 100 * 7))).padStart(2, "0")}/07
          </span>
          <a
            href={profile.resume}
            download
            className="hidden rounded-md bg-rosso px-4 py-2 text-sm font-bold uppercase tracking-wide text-paper transition hover:bg-rosso-deep sm:inline-block"
          >
            Resume ↓
          </a>
          <button
            className="grid h-10 w-10 place-items-center rounded-md border border-line lg:hidden"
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
        <nav className="border-t border-line bg-paper px-4 py-3 lg:hidden" aria-label="Mobile sections">
          {nav.map((n) => (
            <a
              key={n.id}
              href={`#${n.id}`}
              onClick={() => setOpen(false)}
              className="flex items-center justify-between border-b border-line py-3 text-base font-semibold uppercase last:border-0"
            >
              {n.label}
              <span className="font-mono text-xs text-ink-muted">{n.sector}</span>
            </a>
          ))}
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
