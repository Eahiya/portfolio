"use client";

import { useEffect, useRef, useState } from "react";
import { nav } from "@/data/profile";

/** Original top-down car, nose pointing +x. */
export function CarIcon({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size * 0.5} viewBox="0 0 68 34" aria-hidden>
      <rect x="2" y="3" width="10" height="28" rx="2" fill="#141417" />
      <rect x="10" y="1" width="9" height="7" rx="2" fill="#141417" />
      <rect x="10" y="26" width="9" height="7" rx="2" fill="#141417" />
      <rect x="44" y="2" width="8" height="6" rx="2" fill="#141417" />
      <rect x="44" y="26" width="8" height="6" rx="2" fill="#141417" />
      <path d="M8 13 L48 11 L64 15 L64 19 L48 23 L8 21 Z" fill="#d40000" />
      <rect x="58" y="5" width="6" height="24" rx="1.5" fill="#141417" />
      <circle cx="30" cy="17" r="4" fill="#141417" />
      <path d="M20 15 L40 14 L40 20 L20 19 Z" fill="#f5f3ef" opacity="0.9" />
    </svg>
  );
}

type Geo = { d: string; turns: { y: number; x: number; label: string }[]; lut: { y: number; x: number; l: number }[]; len: number; height: number; cx: number };

export function RaceLine() {
  const [geo, setGeo] = useState<Geo | null>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const progRef = useRef<SVGPathElement>(null);
  const carRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<SVGPathElement>(null);

  // Build path from section positions
  useEffect(() => {
    let raf = 0;
    const build = () => {
      if (window.innerWidth < 1440) return setGeo(null);
      const height = document.documentElement.scrollHeight;
      const cx = Math.max(30, (window.innerWidth - 1280) / 4);
      const A = Math.min(22, cx - 12);
      // start below the full-bleed hero film
      const hero = document.getElementById("top");
      const y0 = hero ? hero.getBoundingClientRect().bottom + window.scrollY + 30 : 90;
      let d = `M ${cx} ${y0}`;
      const turns: Geo["turns"] = [];
      nav.forEach((n, i) => {
        const el = document.getElementById(n.id);
        if (!el) return;
        const y = el.getBoundingClientRect().top + window.scrollY + 40;
        const s = i % 2 ? -1 : 1;
        d += ` L ${cx} ${Math.max(y - 140, y0)} C ${cx} ${y - 60}, ${cx + A * s} ${y - 70}, ${cx + A * s} ${y} C ${cx + A * s} ${y + 70}, ${cx} ${y + 60}, ${cx} ${y + 140}`;
        turns.push({ y, x: cx + A * s, label: n.turn });
      });
      d += ` L ${cx} ${height - 60}`;
      setGeo({ d, turns, lut: [], len: 0, height, cx });
    };
    const schedule = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(build);
    };
    schedule();
    const ro = new ResizeObserver(schedule);
    ro.observe(document.body);
    window.addEventListener("resize", schedule);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(raf);
    };
  }, []);

  // Sample the path into a y → length lookup, then follow the scroll
  useEffect(() => {
    if (!geo || !measureRef.current) return;
    const p = measureRef.current;
    const len = p.getTotalLength();
    const lut: Geo["lut"] = [];
    for (let i = 0; i <= 800; i++) {
      const l = (i / 800) * len;
      const pt = p.getPointAtLength(l);
      lut.push({ y: pt.y, x: pt.x, l });
    }
    if (progRef.current) {
      progRef.current.style.strokeDasharray = `${len}`;
    }
    let raf = 0;
    const update = () => {
      const target = window.scrollY + window.innerHeight * 0.55;
      let lo = 0,
        hi = lut.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (lut[mid].y < target) lo = mid + 1;
        else hi = mid;
      }
      const a = lut[Math.max(0, lo - 1)],
        b = lut[Math.min(lut.length - 1, lo + 1)];
      const cur = lut[lo];
      const ang = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
      if (carRef.current) carRef.current.style.transform = `translate(${cur.x - 17}px, ${cur.y - 8.5}px) rotate(${ang}deg)`;
      if (progRef.current) progRef.current.style.strokeDashoffset = `${len - cur.l}`;
    };
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [geo]);

  if (!geo) return null;

  return (
    <div className="pointer-events-none absolute left-0 top-0 z-30 hidden min-[1440px]:block" style={{ width: geo.cx * 2 + 40, height: geo.height }} aria-hidden>
      <svg width={geo.cx * 2 + 40} height={geo.height} className="absolute inset-0 overflow-visible">
        <path ref={measureRef} d={geo.d} fill="none" stroke="none" />
        {/* tarmac + kerb */}
        <path ref={pathRef} d={geo.d} fill="none" stroke="var(--paper-3)" strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />
        <path d={geo.d} fill="none" stroke="var(--carbon)" strokeOpacity={0.25} strokeWidth={1} strokeDasharray="6 10" />
        {/* driven line */}
        <path ref={progRef} d={geo.d} fill="none" stroke="var(--rosso)" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
        {geo.turns.map((t) => (
          <g key={t.label}>
            <circle cx={t.x} cy={t.y} r={4} fill="var(--paper)" stroke="var(--carbon)" strokeWidth={2} />
            <text x={t.x + (t.x > geo.cx ? 10 : -10)} y={t.y + 4} textAnchor={t.x > geo.cx ? "start" : "end"} fontSize={11} className="font-mono" fill="var(--ink-muted)">
              {t.label}
            </text>
          </g>
        ))}
        {/* chequered finish */}
        {Array.from({ length: 8 }).map((_, i) => (
          <rect key={i} x={geo.cx - 16 + (i % 4) * 8} y={geo.height - 70 + Math.floor(i / 4) * 8} width={8} height={8} fill={(i + Math.floor(i / 4)) % 2 ? "var(--carbon)" : "var(--paper)"} />
        ))}
      </svg>
      <div ref={carRef} className="absolute left-0 top-0 will-change-transform" style={{ transformOrigin: "17px 8.5px" }}>
        <CarIcon />
      </div>
    </div>
  );
}
