"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef } from "react";
import { toast, useToasts } from "@/lib/hooks";
import { nav } from "@/data/profile";
import { sound } from "@/lib/sound";

/** Crosshair cursor ring that trails the pointer and grows over interactive things. */
export function Cursor() {
  const ring = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let x = -100,
      y = -100,
      rx = -100,
      ry = -100,
      big = false,
      raf = 0;
    const move = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      const t = e.target as HTMLElement;
      big = !!t.closest("a, button, input, textarea, [role=button], canvas");
    };
    const loop = () => {
      rx += (x - rx) * 0.2;
      ry += (y - ry) * 0.2;
      if (ring.current) {
        ring.current.style.transform = `translate(${rx}px, ${ry}px) translate(-50%, -50%) scale(${big ? 1.8 : 1})`;
        ring.current.style.opacity = "1";
      }
      if (dot.current) dot.current.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
      raf = requestAnimationFrame(loop);
    };
    window.addEventListener("pointermove", move, { passive: true });
    raf = requestAnimationFrame(loop);
    return () => {
      window.removeEventListener("pointermove", move);
      cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <>
      <div
        ref={ring}
        aria-hidden
        className="pointer-events-none fixed left-0 top-0 z-[90] h-8 w-8 rounded-full border-2 border-rosso opacity-0 mix-blend-multiply transition-[scale] duration-200"
        style={{ transition: "transform 0.05s linear" }}
      >
        <span className="absolute left-1/2 top-[-6px] h-2 w-px -translate-x-1/2 bg-rosso" />
        <span className="absolute bottom-[-6px] left-1/2 h-2 w-px -translate-x-1/2 bg-rosso" />
        <span className="absolute left-[-6px] top-1/2 h-px w-2 -translate-y-1/2 bg-rosso" />
        <span className="absolute right-[-6px] top-1/2 h-px w-2 -translate-y-1/2 bg-rosso" />
      </div>
      <div ref={dot} aria-hidden className="pointer-events-none fixed left-0 top-0 z-[90] h-1.5 w-1.5 rounded-full bg-rosso" />
    </>
  );
}

/** Hidden extras: type "13", "box", "drs", or the Konami code. */
export function EasterEggs() {
  useEffect(() => {
    let buf = "";
    const konami = ["arrowup", "arrowup", "arrowdown", "arrowdown", "arrowleft", "arrowright", "arrowleft", "arrowright", "b", "a"];
    let seq: string[] = [];
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea")) return;
      const k = e.key.toLowerCase();
      seq = [...seq, k].slice(-konami.length);
      if (seq.join() === konami.join()) {
        window.dispatchEvent(new Event("drs"));
        toast.show("DRS ENABLED", "Konami code accepted. Scroll faster — the dash shows it.");
        sound.radio();
        seq = [];
      }
      if (k.length !== 1) return;
      buf = (buf + k).slice(-6);
      if (buf.endsWith("13")) {
        toast.show("Lucky #13", "Unlucky for rivals. You found an easter egg.");
        sound.radio();
        burst();
        buf = "";
      } else if (buf.endsWith("box")) {
        toast.show("Box, box!", "Pitting you into the contact section.");
        sound.radio();
        pitTo("contact");
        buf = "";
      } else if (buf.endsWith("drs")) {
        window.dispatchEvent(new Event("drs"));
        toast.show("DRS toggled", "Check the dashboard.");
        sound.radio();
        buf = "";
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return null;
}

/** Chequered-flag confetti */
function burst() {
  const root = document.createElement("div");
  root.className = "pointer-events-none fixed inset-0 z-[95] overflow-hidden";
  document.body.appendChild(root);
  for (let i = 0; i < 70; i++) {
    const s = document.createElement("span");
    const size = 6 + Math.random() * 8;
    s.style.cssText = `position:absolute;left:${50 + (Math.random() - 0.5) * 20}%;top:40%;width:${size}px;height:${size}px;background:${
      i % 3 === 0 ? "#d40000" : i % 2 ? "#141417" : "#f5f3ef"
    };outline:1px solid #141417;`;
    root.appendChild(s);
    const dx = (Math.random() - 0.5) * 900;
    const dy = -200 - Math.random() * 400;
    s.animate(
      [
        { transform: "translate(0,0) rotate(0)", opacity: 1 },
        { transform: `translate(${dx}px, ${dy + 900}px) rotate(${Math.random() * 720}deg)`, opacity: 0 },
      ],
      { duration: 1600 + Math.random() * 900, easing: "cubic-bezier(.2,.6,.4,1)", fill: "forwards" }
    );
  }
  setTimeout(() => root.remove(), 2800);
}

/** Pit-stop wipe, then jump to a section. */
export function pitTo(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    el.scrollIntoView();
    return;
  }
  const w = document.createElement("div");
  w.className = "pointer-events-none fixed inset-0 z-[80] overflow-hidden";
  w.innerHTML = `<div class="pit-wipe absolute -inset-y-10 -left-1/2 flex w-[200%] items-center justify-center" style="background:var(--rosso);transform:translateX(-100%) skewX(-18deg)">
    <div class="absolute inset-y-0 right-[6%] w-5" style="background:var(--paper)"></div>
    <span class="headline text-6xl md:text-8xl" style="color:var(--paper);transform:skewX(18deg)">${nav.find((n) => n.id === id)?.label ?? (id === "sculpture" ? "The lap, sculpted" : id.replace("-", " "))}</span></div>`;
  document.body.appendChild(w);
  sound.beep(420, 0.08, "square", 0.04);
  setTimeout(() => {
    const top = el.getBoundingClientRect().top + window.scrollY - 64;
    window.scrollTo({ top, behavior: "instant" as ScrollBehavior });
    history.replaceState(null, "", `#${id}`);
  }, 340);
  setTimeout(() => w.remove(), 800);
}

export function Toasts() {
  const toasts = useToasts();
  return (
    <div className="pointer-events-none fixed left-1/2 top-20 z-[96] flex -translate-x-1/2 flex-col items-center gap-2" aria-live="polite">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10 }}
            className="carbon rounded-lg border-l-4 border-rosso px-5 py-3 shadow-2xl"
          >
            <p className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-rosso">{t.title}</p>
            {t.body && <p className="mt-0.5 text-sm text-paper">{t.body}</p>}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
