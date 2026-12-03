"use client";

import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { profile } from "@/data/profile";
import { film, useIntroDone, useReducedMotion } from "@/lib/hooks";
import { pitTo } from "./Extras";

// Opening film: the first 53 seconds, muted and looping, played from YouTube.
const VIDEO_ID = "EAqe1HDyFSA";
const CLIP_END = 53;
const WORDS = ["Driven", "by", "data"];

type Cmd = "playVideo" | "pauseVideo" | "seekTo" | "mute" | "unMute";

export function Hero() {
  const reduced = useReducedMotion();
  const frame = useRef<HTMLIFrameElement>(null);
  const section = useRef<HTMLElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [failed, setFailed] = useState(false);
  const sendRef = useRef<((func: Cmd, args?: unknown[]) => void) | null>(null);

  const go = useIntroDone(); // the preloader has lifted
  // Build the embed URL on the client (it needs our origin for the JS API).
  useEffect(() => {
    if (reduced) return;
    const q = new URLSearchParams({
      autoplay: "1",
      mute: "1",
      controls: "0",
      start: "0",
      end: String(CLIP_END),
      playsinline: "1",
      rel: "0",
      iv_load_policy: "3",
      disablekb: "1",
      fs: "0",
      enablejsapi: "1",
      origin: window.location.origin,
    });
    const t = setTimeout(() => setSrc(`https://www.youtube-nocookie.com/embed/${VIDEO_ID}?${q}`), 0);
    return () => clearTimeout(t);
  }, [reduced]);

  // Talk to the player over postMessage: loop at 53 s, pause off-screen.
  useEffect(() => {
    if (!src) return;
    const send = (func: Cmd, args: unknown[] = []) =>
      frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args }), "*");
    const restart = () => {
      send("seekTo", [0, true]);
      send("playVideo");
    };

    const onMsg = (e: MessageEvent) => {
      if (!/youtube(-nocookie)?\.com$/.test(new URL(e.origin).hostname)) return;
      let data: { event?: string; info?: { playerState?: number; currentTime?: number } | number | null };
      try {
        data = typeof e.data === "string" ? JSON.parse(e.data) : e.data;
      } catch {
        return;
      }
      // e.g. 150/101: the owner blocks playback on other sites — keep the poster
      if (data.event === "onError") {
        setFailed(true);
        film.failed();
        return;
      }
      const info = data.info;
      const state = typeof info === "number" ? info : info?.playerState;
      const time = typeof info === "object" ? info?.currentTime : undefined;
      if (state === 1) {
        setPlaying(true);
        film.playing();
      }
      if (state === 0 || (time !== undefined && time >= CLIP_END - 0.25)) restart();
    };
    window.addEventListener("message", onMsg);

    const el = frame.current;
    const listen = () =>
      el?.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: VIDEO_ID, channel: "widget" }), "*");
    el?.addEventListener("load", listen);

    const io = new IntersectionObserver(([e]) => send(e.isIntersecting ? "playVideo" : "pauseVideo"), {
      threshold: 0.05,
    });
    if (section.current) io.observe(section.current);

    sendRef.current = send;

    // "Enter with sound" on the preloader
    const onSound = () => {
      send("unMute");
      send("playVideo");
      setMuted(false);
    };
    window.addEventListener("film:sound", onSound);

    return () => {
      window.removeEventListener("message", onMsg);
      window.removeEventListener("film:sound", onSound);
      el?.removeEventListener("load", listen);
      io.disconnect();
    };
  }, [src]);

  const toggleSound = () => {
    sendRef.current?.(muted ? "unMute" : "mute");
    setMuted((m) => !m);
  };

  return (
    <section id="top" ref={section} className="relative h-[100svh] min-h-[560px] p-2 md:p-3">
      <div className="video-cover carbon relative h-full overflow-hidden rounded-[18px]">
        {/* Poster: shows until the film is playing, and stays if it can't load */}
        <div aria-hidden className="absolute inset-0">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_70%_30%,rgba(212,0,0,0.35),transparent_60%)]" />
          <div className="absolute -left-[10%] bottom-[12%] h-[22%] w-[55%] -skew-x-[28deg] bg-rosso/90" />
          <div className="absolute -left-[10%] bottom-[8%] h-[3%] w-[40%] -skew-x-[28deg] bg-paper/80" />
          <span className="headline absolute -right-[4%] -top-[8%] text-[60vh] text-transparent [-webkit-text-stroke:2px_rgba(245,243,239,0.08)]">
            13
          </span>
        </div>

        {src && !failed && (
          <iframe
            ref={frame}
            src={src}
            title="Formula 1 opening film"
            allow="autoplay; encrypted-media; picture-in-picture"
            tabIndex={-1}
            aria-hidden
            className={`transition-opacity duration-1000 ${playing ? "opacity-100" : "opacity-0"}`}
          />
        )}

        {/* legibility wash */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/45 via-black/10 to-black/55" />

        {/* Headline */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center text-paper">
          <h1 className="headline flex flex-wrap justify-center gap-x-[0.16em] text-[clamp(5.5rem,24vw,9rem)] md:text-[12.5vw] !font-semibold drop-shadow-[0_4px_30px_rgba(0,0,0,0.35)]">
            <span className="sr-only">{profile.name} — </span>
            {WORDS.map((w, i) => (
              <span key={w} className="inline-block overflow-hidden pb-[0.04em]">
                <motion.span
                  className="inline-block"
                  initial={{ y: "105%" }}
                  animate={go ? { y: "0%" } : {}}
                  transition={{ duration: 0.9, delay: 0.15 + i * 0.12, ease: [0.22, 1, 0.36, 1] }}
                >
                  {w}
                </motion.span>
              </span>
            ))}
          </h1>
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={go ? { opacity: 1, y: 0 } : {}}
            transition={{ delay: 0.7 }}
            className="label mt-6 text-paper/85"
          >
            {profile.name} · #{profile.number} · {profile.role}
          </motion.p>
        </div>

        {/* Scroll cue */}
        <div className="pointer-events-none absolute inset-x-0 bottom-8 flex flex-col items-center gap-3 text-paper md:bottom-10">
          <span className="label">Scroll to explore</span>
          <span className="scroll-cue block h-14 w-px bg-paper/80" />
        </div>

        {/* Sound toggle for the film */}
        {src && playing && (
          <button
            onClick={toggleSound}
            aria-pressed={!muted}
            className="label absolute bottom-5 left-5 z-10 flex items-center gap-2 rounded-full border border-paper/40 bg-black/25 px-3.5 py-2 text-paper backdrop-blur transition hover:bg-black/50"
          >
            <span className={`h-1.5 w-1.5 rounded-full ${muted ? "bg-paper/50" : "animate-pulse bg-rosso"}`} />
            {muted ? "Sound off" : "Sound on"}
          </button>
        )}

        {/* Notched CTA in the bottom-right corner */}
        <div className="notch-br absolute bottom-0 right-0 z-10 rounded-tl-[18px] bg-paper pl-2.5 pt-2.5">
          <a
            href="#driver"
            onClick={(e) => {
              e.preventDefault();
              pitTo("driver");
            }}
            className="label flex items-center gap-3 rounded-[12px] bg-rosso px-5 py-3.5 text-paper transition hover:bg-rosso-deep"
          >
            <span aria-hidden className="text-base leading-none">+</span>
            Meet the driver
          </a>
        </div>
      </div>
    </section>
  );
}
