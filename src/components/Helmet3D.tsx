"use client";

import { useEffect, useRef, useState } from "react";
import { Helmet } from "./Helmet";

type Api = ReturnType<(typeof import("@/lib/helmet3d"))["createHelmet"]>;

/**
 * The hero helmet in real-time 3D. The SVG helmet shows first (and stays for
 * devices without WebGL); the 3D one crossfades in once three.js has loaded.
 * Follows the pointer, can be dragged to spin, spins in when `play` turns true.
 */
export function Helmet3D({ play }: { play: boolean }) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const api = useRef<Api | null>(null);
  const [ready, setReady] = useState(false);
  const [hint, setHint] = useState(true);

  useEffect(() => {
    const el = wrap.current!;
    const cv = canvas.current!;
    let cancelled = false;
    let visible = true;

    const onResize = () => api.current?.resize(cv.clientWidth, cv.clientHeight);
    const hero = el.closest("section") ?? document.body;
    const onMove = (e: PointerEvent) => {
      const r = hero.getBoundingClientRect();
      api.current?.point(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
      api.current?.dragMove(e.clientX);
    };
    const onUp = () => api.current?.dragEnd();

    const boot = async () => {
      try {
        const probe = document.createElement("canvas");
        if (!probe.getContext("webgl2") && !probe.getContext("webgl")) return; // keep the SVG
        const { createHelmet } = await import("@/lib/helmet3d");
        if (cancelled) return;
        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        api.current = createHelmet(cv, { reducedMotion });
        onResize();
        if (visible) api.current.start();
        setReady(true);
      } catch (e) {
        console.error("[helmet3d]", e);
      }
    };
    // Build the helmet only when it's about to scroll into view: three.js and the
    // lighting setup take seconds on a phone, and must not compete with the opening.
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number })
      .requestIdleCallback;
    let booted = false;
    const near = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting || booted) return;
        booted = true;
        near.disconnect();
        if (idle) idle(() => void boot(), { timeout: 800 });
        else setTimeout(() => void boot(), 100);
      },
      { rootMargin: "100% 0px" },
    );
    near.observe(el);

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) api.current?.start();
      else api.current?.stop();
    });
    io.observe(el);
    hero.addEventListener("pointermove", onMove as EventListener);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("resize", onResize);
    return () => {
      cancelled = true;
      near.disconnect();
      io.disconnect();
      hero.removeEventListener("pointermove", onMove as EventListener);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("resize", onResize);
      api.current?.dispose();
      api.current = null;
    };
  }, []);

  useEffect(() => {
    if (play && ready) api.current?.spinIn();
  }, [play, ready]);

  return (
    <div ref={wrap} className="relative aspect-[48/34] w-full">
      <div className={`absolute inset-0 transition-opacity duration-700 ${ready ? "opacity-0" : "opacity-100"}`}>
        <div className="helmet-float">
          <Helmet className="h-auto w-full drop-shadow-[0_30px_40px_rgba(20,20,23,0.25)]" />
        </div>
      </div>
      <canvas
        ref={canvas}
        className={`absolute -inset-[12%] h-[124%] w-[124%] cursor-grab touch-pan-y transition-opacity duration-700 active:cursor-grabbing ${
          ready ? "opacity-100" : "opacity-0"
        }`}
        aria-label="Eahiya's #13 race helmet in 3D — drag to spin"
        role="img"
        onPointerDown={(e) => {
          api.current?.dragStart(e.clientX);
          setHint(false);
        }}
      />
      {ready && (
        <span
          className={`pointer-events-none absolute -bottom-1 right-0 font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted transition-opacity duration-500 ${
            hint ? "opacity-100" : "opacity-0"
          }`}
        >
          ⟲ Drag to spin
        </span>
      )}
    </div>
  );
}
