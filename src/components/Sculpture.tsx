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
  const dotRef = useRef<SVGCircleElement>(null);
  const clipRef = useRef<SVGRectElement>(null);
  const cursorRef = useRef<SVGLineElement>(null);
  const camTagRef = useRef<HTMLDivElement>(null);
  const camNameRef = useRef<HTMLSpanElement>(null);
  const camNumRef = useRef<HTMLSpanElement>(null);
  const deltaRef = useRef<HTMLSpanElement>(null);

  // circuit map and full-lap speed trace for the dashboard strip
  const hud = useMemo(() => {
    const { samples, bounds, length } = lap;
    const pad = 40;
    const vb = `${bounds.minX - pad} ${-bounds.maxY - pad} ${bounds.maxX - bounds.minX + pad * 2} ${bounds.maxY - bounds.minY + pad * 2}`;
    const step = Math.max(1, Math.floor(samples.length / 240));
    const map = samples.filter((_, i) => i % step === 0).map((s, i) => `${i ? "L" : "M"}${s.x.toFixed(1)},${(-s.y).toFixed(1)}`).join(" ") + " Z";
    const trace = samples.filter((_, i) => i % step === 0).map((s, i) => `${i ? "L" : "M"}${((s.d / length) * 1000).toFixed(1)},${(58 - (s.speed / 340) * 54).toFixed(1)}`).join(" ");
    const strokeW = (bounds.maxX - bounds.minX) / 40;
    return { vb, map, trace, strokeW, length };
  }, [lap]);

  useEffect(() => {
    const sec = section.current!;
    const cv = canvas.current!;
    let scene: Awaited<ReturnType<typeof import("@/lib/sculpture")["createSculpture"]>> | null = null;
    let visible = false;
    let cancelled = false;
    // corners in lap order, to find the next one from any distance
    const corners = [...lap.corners].sort((a, b) => a.d - b.d);
    const cornerText = (sample: { d: number; corner?: string }) => {
      if (sample.corner) return sample.corner;
      if (!corners.length) return "—";
      const next = corners.find((c) => c.d > sample.d) ?? corners[0];
      const gap = (next.d - sample.d + lap.length) % lap.length;
      return `→ ${next.name} · ${Math.round(gap / 10) * 10} m`;
    };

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
        let camId: number | null = null;
        scene = createSculpture(cv, lap, {
          reducedMotion,
          onFrame: ({ sample, mode, cam, delta }) => {
            // a TV-style tag slides in on every camera cut
            if (cam.id !== camId) {
              camId = cam.id;
              const tag = camTagRef.current;
              if (camNameRef.current) camNameRef.current.textContent = cam.label;
              if (camNumRef.current) camNumRef.current.textContent = cam.id < 0 ? "Wide" : `Cam ${cam.id + 1}`;
              if (tag) {
                tag.classList.remove("cam-cut");
                void tag.offsetWidth; // restart the animation
                tag.classList.add("cam-cut");
              }
            }
            if (n++ % 3) return;
            if (distRef.current) distRef.current.textContent = String(Math.round(sample.d)).padStart(4, "0");
            if (speedRef.current) speedRef.current.textContent = String(Math.round(sample.speed));
            if (gearRef.current) gearRef.current.textContent = String(sample.gear);
            if (thrRef.current) thrRef.current.style.transform = `scaleX(${sample.throttle / 100})`;
            if (brkRef.current) brkRef.current.style.transform = `scaleX(${sample.brake / 100})`;
            if (cornerRef.current) cornerRef.current.textContent = cornerText(sample);
            const dEl = deltaRef.current;
            if (dEl) {
              // F1 TV convention: red when behind the reference lap, green when ahead
              const r = Math.round(delta * 1000) / 1000;
              dEl.textContent = `${r > 0 ? "+" : r < 0 ? "−" : "±"}${Math.abs(r).toFixed(3)}`;
              dEl.style.color = r > 0 ? "#ff3b30" : r < 0 ? "#2fd36b" : "";
            }
            dotRef.current?.setAttribute("cx", String(sample.x));
            dotRef.current?.setAttribute("cy", String(-sample.y));
            const fx = (sample.d / hud.length) * 1000;
            clipRef.current?.setAttribute("width", String(fx));
            cursorRef.current?.setAttribute("x1", String(fx));
            cursorRef.current?.setAttribute("x2", String(fx));
            if (modeRef.current) modeRef.current.textContent = mode === "chase" ? `${cam.label} · scroll to drive` : "Overview · live lap";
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
  }, [lap, hud]);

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
              Every sample from the Data Lab, built in 3D. Scroll to drive the lap and the wall rises behind the car: its height is speed, with a line every 20 km/h. White is full throttle and{" "}
              <span className="text-rosso">red is braking</span>. Keep going to pull out and see the whole lap.
            </p>
          </div>
        </div>

        {/* broadcast camera tag */}
        <div ref={camTagRef} className="pointer-events-none absolute right-4 top-24 hidden items-stretch overflow-hidden rounded-sm font-mono text-[10px] uppercase tracking-[0.2em] md:right-8 md:top-28 md:flex" aria-hidden>
          <span className="flex items-center gap-1.5 bg-rosso px-2 py-1.5 font-semibold text-paper">
            <i className="h-1.5 w-1.5 animate-pulse rounded-full bg-paper" />
            Live
          </span>
          <span ref={camNumRef} className="bg-paper px-2 py-1.5 font-semibold text-ink">Cam 1</span>
          <span ref={camNameRef} className="bg-[#141417]/90 px-2.5 py-1.5 text-paper">Chase cam</span>
        </div>

        {/* live telemetry strip */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0e0e11] via-[#0e0e11]/80 to-transparent pb-6 pt-16">
          <div className="mx-auto max-w-7xl px-4 md:px-8">
            <div className="mb-3 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.2em] text-on-carbon-muted">
              <span ref={modeRef} className="min-w-0 truncate">
                Chase cam · scroll to drive
              </span>
              <span className="flex shrink-0 items-center gap-4">
                <span className="flex items-center gap-2 rounded-sm border border-line-carbon bg-[#141417]/90 px-2 py-1">
                  <i className="h-2 w-2 rounded-full border border-[#dfe6ff] bg-[#dfe6ff]/30" aria-hidden />
                  <span className="hidden sm:inline">Ghost · best lap Δ</span>
                  <span className="sm:hidden">Δ best</span>
                  <span ref={deltaRef} className="text-xs font-bold tabular text-paper">
                    ±0.000
                  </span>
                </span>
              </span>
              <span className="hidden gap-4 lg:flex">
                <span className="flex items-center gap-1.5"><i className="h-2 w-2 bg-paper" />Full throttle</span>
                <span className="flex items-center gap-1.5"><i className="h-2 w-2 bg-[#6b6b75]" />Lift</span>
                <span className="flex items-center gap-1.5"><i className="h-2 w-2 bg-rosso" />Braking</span>
              </span>
            </div>
            <div className="mb-px grid grid-cols-[76px_1fr] gap-px overflow-hidden rounded-t-lg border border-b-0 border-line-carbon bg-line-carbon sm:grid-cols-[112px_1fr]">
              <div className="bg-[#141417]/90 p-2">
                <svg viewBox={hud.vb} className="h-14 w-full sm:h-16" aria-hidden>
                  <path d={hud.map} fill="none" stroke="#3a3a42" strokeWidth={hud.strokeW * 1.6} strokeLinejoin="round" />
                  <path d={hud.map} fill="none" stroke="#f5f3ef" strokeOpacity={0.55} strokeWidth={hud.strokeW * 0.35} strokeLinejoin="round" />
                  <circle ref={dotRef} r={hud.strokeW * 1.4} fill="#d40000" stroke="#f5f3ef" strokeWidth={hud.strokeW * 0.4} />
                </svg>
              </div>
              <div className="relative bg-[#141417]/90 px-3 py-2">
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-on-carbon-muted">Speed trace · lap</p>
                <svg viewBox="0 0 1000 60" preserveAspectRatio="none" className="mt-1 h-10 w-full sm:h-11" aria-hidden>
                  <defs>
                    <clipPath id="sculpt-drawn">
                      <rect ref={clipRef} x="0" y="0" width="0" height="60" />
                    </clipPath>
                  </defs>
                  {[100, 200, 300].map((v) => (
                    <line key={v} x1="0" x2="1000" y1={58 - (v / 340) * 54} y2={58 - (v / 340) * 54} stroke="#26262d" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                  ))}
                  <path d={hud.trace} fill="none" stroke="#3a3a42" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
                  <path d={hud.trace} fill="none" stroke="#d40000" strokeWidth="2" vectorEffect="non-scaling-stroke" clipPath="url(#sculpt-drawn)" />
                  <line ref={cursorRef} x1="0" x2="0" y1="0" y2="60" stroke="#f5f3ef" strokeOpacity="0.7" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                </svg>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-px overflow-hidden rounded-b-lg border border-line-carbon bg-line-carbon font-mono tabular sm:grid-cols-6">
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
