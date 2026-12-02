"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { generateLap } from "@/lib/telemetry";

// Scroll-driven 3D "telemetry sculpture" of the simulated lap.
// three.js is only downloaded when this section gets close to the viewport.

export function Sculpture() {
  const lap = useMemo(() => generateLap(), []);
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<"idle" | "loading" | "ready" | "failed">("idle");
  const distRef = useRef<HTMLSpanElement>(null);
  const speedRef = useRef<HTMLSpanElement>(null);
  const gearRef = useRef<HTMLSpanElement>(null);
  const thrRef = useRef<HTMLDivElement>(null);
  const brkRef = useRef<HTMLDivElement>(null);
  const cornerRef = useRef<HTMLSpanElement>(null);
  const modeRef = useRef<HTMLSpanElement>(null);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sec = section.current!;
    const cv = canvas.current!;
    let scene: Awaited<ReturnType<typeof import("@/lib/sculpture")["createSculpture"]>> | null = null;
    let visible = false;
    let cancelled = false;
    let lastCorner = "—";

    const progress = () => {
      const r = sec.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - window.innerHeight)));
      if (barRef.current) barRef.current.style.transform = `scaleX(${p})`;
      return p;
    };
    const onScroll = () => scene?.setProgress(progress());
    const onResize = () => scene?.resize(cv.clientWidth, cv.clientHeight);

    const load = async () => {
      setState("loading");
      try {
        const { createSculpture } = await import("@/lib/sculpture");
        if (cancelled) return;
        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        let n = 0;
        scene = createSculpture(cv, lap, {
          reducedMotion,
          onFrame: ({ sample, mode }) => {
            if (n++ % 3) return;
            if (sample.corner) lastCorner = sample.corner;
            if (distRef.current) distRef.current.textContent = String(Math.round(sample.d)).padStart(4, "0");
            if (speedRef.current) speedRef.current.textContent = String(Math.round(sample.speed));
            if (gearRef.current) gearRef.current.textContent = String(sample.gear);
            if (thrRef.current) thrRef.current.style.transform = `scaleX(${sample.throttle / 100})`;
            if (brkRef.current) brkRef.current.style.transform = `scaleX(${sample.brake / 100})`;
            if (cornerRef.current) cornerRef.current.textContent = lastCorner;
            if (modeRef.current) modeRef.current.textContent = mode === "chase" ? "Chase cam · scroll to drive" : "Overview · live lap";
          },
        });
        onResize();
        scene.setProgress(progress());
        setState("ready");
        if (visible) scene.start();
      } catch (e) {
        console.error("[sculpture]", e);
        setState("failed");
      }
    };

    // start loading early, render only while on screen
    const near = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !scene && !cancelled) {
          near.disconnect();
          void load();
        }
      },
      { rootMargin: "800px 0px" }
    );
    const onScreen = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) scene?.start();
      else scene?.stop();
    });
    near.observe(sec);
    onScreen.observe(sec);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      cancelled = true;
      near.disconnect();
      onScreen.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      scene?.dispose();
    };
  }, [lap]);

  return (
    <section id="sculpture" ref={section} className="relative bg-[#0e0e11] text-paper" style={{ height: "340vh" }} aria-label="3D telemetry sculpture">
      <div className="sticky top-0 h-screen overflow-hidden">
        <canvas ref={canvas} className="absolute inset-0 h-full w-full" aria-hidden />

        {state !== "ready" && (
          <div className="absolute inset-0 grid place-items-center font-mono text-xs uppercase tracking-[0.25em] text-on-carbon-muted">
            {state === "failed" ? "3D view unavailable on this device — WebGL is off" : "Building the sculpture…"}
          </div>
        )}

        {/* copy */}
        <div className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-[#0e0e11] via-[#0e0e11]/70 to-transparent pb-16 pt-24">
          <div className="mx-auto max-w-7xl px-4 md:px-8">
            <div className="flex items-center gap-3 font-mono text-xs uppercase tracking-[0.2em] text-on-carbon-muted">
              <span className="rounded-sm bg-rosso px-1.5 py-0.5 font-semibold text-paper">S1</span>
              <span className="font-bold">3D</span>
              <span className="h-px w-16 bg-line-carbon" />
              <span>Telemetry sculpture</span>
            </div>
            <h2 className="mt-4 max-w-3xl text-4xl font-black uppercase leading-[0.95] tracking-tight md:text-6xl">
              The lap, <span className="text-rosso">sculpted.</span>
            </h2>
            <p className="mt-3 max-w-xl text-sm text-on-carbon-muted md:text-base">
              Every sample from the Data Lab, built in 3D. Wall height is speed, with a contour every 20 km/h. White is full throttle and{" "}
              <span className="text-rosso">red is braking</span>. Scroll to ride along, then keep going to pull out.
            </p>
          </div>
        </div>

        {/* live telemetry strip */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0e0e11] via-[#0e0e11]/80 to-transparent pb-6 pt-16">
          <div className="mx-auto max-w-7xl px-4 md:px-8">
            <div className="mb-3 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.2em] text-on-carbon-muted">
              <span ref={modeRef}>Chase cam · scroll to drive</span>
              <span className="hidden gap-4 sm:flex">
                <span className="flex items-center gap-1.5"><i className="h-2 w-2 bg-paper" />Full throttle</span>
                <span className="flex items-center gap-1.5"><i className="h-2 w-2 bg-[#6b6b75]" />Lift</span>
                <span className="flex items-center gap-1.5"><i className="h-2 w-2 bg-rosso" />Braking</span>
              </span>
            </div>
            <div className="grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-line-carbon bg-line-carbon font-mono tabular sm:grid-cols-6">
              {[
                ["Dist", <><span ref={distRef}>0000</span><small className="text-on-carbon-muted"> m</small></>],
                ["Speed", <><span ref={speedRef} className="text-paper">0</span><small className="text-on-carbon-muted"> km/h</small></>],
                ["Gear", <span key="g" ref={gearRef}>N</span>],
                ["Corner", <span key="c" ref={cornerRef}>—</span>],
                ["Throttle", <div key="t" className="mt-2 h-1.5 w-full bg-carbon-3"><div ref={thrRef} className="h-full origin-left bg-green" style={{ transform: "scaleX(0)" }} /></div>],
                ["Brake", <div key="b" className="mt-2 h-1.5 w-full bg-carbon-3"><div ref={brkRef} className="h-full origin-left bg-rosso" style={{ transform: "scaleX(0)" }} /></div>],
              ].map(([label, value]) => (
                <div key={label as string} className="bg-[#141417]/90 px-3 py-2.5">
                  <p className="text-[10px] uppercase tracking-[0.2em] text-on-carbon-muted">{label}</p>
                  <div className="text-lg font-bold">{value}</div>
                </div>
              ))}
            </div>
            <div className="mt-3 h-[2px] w-full bg-line-carbon">
              <div ref={barRef} className="h-full origin-left bg-rosso" style={{ transform: "scaleX(0)" }} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
