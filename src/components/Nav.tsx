"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { nav, profile } from "@/data/profile";
import { useEngineEnabled, useSoundEnabled } from "@/lib/hooks";
import { sound } from "@/lib/sound";
import { pitTo } from "./Extras";

export function Nav() {
  const [progress, setProgress] = useState(0);
  const [overHero, setOverHero] = useState(true);
  const [active, setActive] = useState<string>("");
  const [chapters, setChapters] = useState(false);
  const [menu, setMenu] = useState(false);
  const chaptersRef = useRef<HTMLDivElement>(null);
  const soundOn = useSoundEnabled();
  const engineOn = useEngineEnabled();

  useEffect(() => {
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(max > 0 ? window.scrollY / max : 0);
      // light controls whenever a dark (carbon) surface sits under them
      const under = document
        .elementsFromPoint(window.innerWidth - 40, 44)
        .find((el) => !el.closest("[data-nav], .preloader"));
      setOverHero(!!under?.closest(".carbon, [data-dark]"));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("intro:done", onScroll);

    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: "-45% 0px -50% 0px" },
    );
    nav.forEach((n) => {
      const el = document.getElementById(n.id);
      if (el) io.observe(el);
    });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("intro:done", onScroll);
      io.disconnect();
    };
  }, []);

  // close the chapters list on outside click / Escape
  useEffect(() => {
    if (!chapters && !menu) return;
    const onDown = (e: PointerEvent) => {
      if (chapters && !chaptersRef.current?.contains(e.target as Node)) setChapters(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setChapters(false);
        setMenu(false);
      }
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [chapters, menu]);

  const go = (id: string) => {
    setChapters(false);
    setMenu(false);
    pitTo(id);
  };
  const light = overHero && !menu;
  const current = nav.find((n) => n.id === active);

  return (
    <>
      {/* lap progress */}
      <div className="fixed inset-x-0 top-0 z-[60] h-[2px]">
        <div className="h-full bg-rosso transition-[width] duration-150" style={{ width: `${progress * 100}%` }} />
      </div>

      {/* Phones: once past the hero, a solid bar behind the logo and controls so text doesn't scroll into them */}
      <div
        aria-hidden
        className={`fixed inset-x-0 top-0 z-40 h-[4.25rem] border-b border-line bg-paper/95 backdrop-blur transition-opacity duration-200 md:hidden ${
          overHero || menu ? "pointer-events-none opacity-0" : "opacity-100"
        }`}
      />

      {/* Logo tab, notched into the hero frame's corner */}
      <a
        href="#top"
        onClick={(e) => {
          e.preventDefault();
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        aria-label={`EA13: ${profile.name}, back to top`}
        className="notch-tl fixed left-2 top-2 z-50 flex min-w-[12.5vw] items-end justify-center gap-0.5 rounded-br-[18px] bg-paper pb-2.5 pl-3 pr-4 pt-2 md:left-3 md:top-3 md:pb-3 md:pl-4 md:pr-5"
      >
        <span className="headline text-[2.6rem] italic leading-none md:text-5xl">EA</span>
        <span className="headline text-[2.6rem] italic leading-none text-rosso md:text-5xl">13</span>
      </a>

      {/* Right-hand controls */}
      <div
        data-nav
        className={`fixed right-4 top-5 z-50 flex items-center gap-3 sm:gap-5 transition-colors md:right-8 md:top-7 ${
          light ? "text-paper" : "text-ink"
        }`}
      >
        <div ref={chaptersRef} className="relative hidden sm:block">
          <button
            onClick={() => setChapters((o) => !o)}
            aria-expanded={chapters}
            className="label flex items-center gap-2.5 py-2"
          >
            {current ? <span className="text-rosso">{current.turn}</span> : null}
            Chapters
            <span aria-hidden className={`inline-block transition-transform ${chapters ? "rotate-180" : ""}`}>
              ⌄
            </span>
          </button>
          <AnimatePresence>
            {chapters && (
              <motion.ol
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
                className="absolute right-0 top-full mt-2 w-64 overflow-hidden rounded-[14px] bg-paper p-2 text-ink shadow-2xl ring-1 ring-line"
              >
                {nav.map((n) => (
                  <li key={n.id}>
                    <a
                      href={`#${n.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        go(n.id);
                      }}
                      className={`flex items-center justify-between rounded-[10px] px-3 py-2.5 text-sm font-semibold uppercase tracking-wide transition hover:bg-paper-2 ${
                        active === n.id ? "bg-paper-2" : ""
                      }`}
                    >
                      {n.label}
                      <span className={`font-mono text-[11px] ${active === n.id ? "text-rosso" : "text-ink-faint"}`}>
                        {n.turn}
                      </span>
                    </a>
                  </li>
                ))}
              </motion.ol>
            )}
          </AnimatePresence>
        </div>

        <Link href="/quick-look" className="label hidden py-2 hover:text-rosso md:block">
          Quick look
        </Link>
        <a
          href={profile.resume}
          download
          className="label rounded-[10px] bg-rosso px-3.5 py-2.5 text-paper transition hover:bg-rosso-deep"
        >
          CV ↓
        </a>

        <button
          onClick={() => setMenu((o) => !o)}
          aria-expanded={menu}
          aria-label={menu ? "Close menu" : "Open menu"}
          className="flex h-10 w-10 flex-col items-end justify-center gap-[7px]"
        >
          <span
            className={`block h-[3px] rounded-full bg-current transition-all ${menu ? "w-8 translate-y-[5px] rotate-45" : "w-9"}`}
          />
          <span
            className={`block h-[3px] rounded-full bg-current transition-all ${menu ? "w-8 -translate-y-[5px] -rotate-45" : "w-7"}`}
          />
        </button>
      </div>

      {/* Full menu */}
      <AnimatePresence>
        {menu && (
          <motion.div
            initial={{ clipPath: "inset(0 0 100% 0)" }}
            animate={{ clipPath: "inset(0 0 0% 0)" }}
            exit={{ clipPath: "inset(0 0 100% 0)" }}
            transition={{ duration: 0.5, ease: [0.76, 0, 0.24, 1] }}
            className="fixed inset-0 z-[45] overflow-y-auto bg-paper"
          >
            <div className="mx-auto grid min-h-full max-w-7xl gap-12 px-4 pb-10 pt-28 md:grid-cols-[1.4fr_1fr] md:px-8">
              <ol className="space-y-1">
                {nav.map((n, i) => (
                  <motion.li
                    key={n.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15 + i * 0.03 }}
                  >
                    <a
                      href={`#${n.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        go(n.id);
                      }}
                      className="group flex items-baseline gap-4"
                    >
                      <span className="font-mono text-xs text-ink-faint">{n.turn}</span>
                      <span className="headline text-5xl transition group-hover:text-rosso md:text-7xl">{n.label}</span>
                    </a>
                  </motion.li>
                ))}
              </ol>

              <div className="space-y-8 md:pt-4">
                <div>
                  <p className="label text-ink-muted">Sound</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      onClick={() => {
                        sound.unlock();
                        sound.setEnabled(!soundOn);
                      }}
                      aria-pressed={soundOn}
                      className={`label rounded-[10px] px-4 py-2.5 ${soundOn ? "bg-carbon text-paper" : "bg-paper-2"}`}
                    >
                      Effects {soundOn ? "on" : "off"}
                    </button>
                    <button
                      onClick={() => {
                        sound.unlock();
                        sound.setEngineEnabled(!engineOn);
                      }}
                      aria-pressed={engineOn}
                      className={`label rounded-[10px] px-4 py-2.5 ${engineOn && soundOn ? "bg-carbon text-paper" : "bg-paper-2"}`}
                    >
                      Engine {engineOn ? "on" : "off"}
                    </button>
                  </div>
                </div>
                <div>
                  <p className="label text-ink-muted">Contact</p>
                  <ul className="mt-3 space-y-2 text-lg font-semibold">
                    <li>
                      <a href={`mailto:${profile.email}`} className="hover:text-rosso">
                        {profile.email}
                      </a>
                    </li>
                    <li>
                      <a href={profile.linkedin} target="_blank" rel="noreferrer" className="hover:text-rosso">
                        LinkedIn ↗
                      </a>
                    </li>
                    <li>
                      <a href={profile.github} target="_blank" rel="noreferrer" className="hover:text-rosso">
                        GitHub ↗
                      </a>
                    </li>
                  </ul>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={profile.resume}
                    download
                    className="label inline-flex rounded-[10px] bg-rosso px-6 py-3.5 text-paper hover:bg-rosso-deep"
                  >
                    Download CV ↓
                  </a>
                  <Link
                    href="/quick-look"
                    className="label inline-flex rounded-[10px] border border-ink px-6 py-3.5 hover:bg-carbon hover:text-paper"
                  >
                    Quick look
                  </Link>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
