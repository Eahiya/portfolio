"use client";

import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { preload } from "react-dom";
import { profile } from "@/data/profile";
import { film, useIntroDone, useReducedMotion } from "@/lib/hooks";
import { pitTo } from "./Extras";

// Opening film: a self-hosted, 53-second clip (muted, looping) at
// public/media/hero.mp4 (720p) and hero-mobile.mp4 (480p, phones) — see README "Opening film".
// Point NEXT_PUBLIC_HERO_VIDEO at any URL to host it elsewhere; if it's missing, the poster stays.
const VIDEO_SRC = process.env.NEXT_PUBLIC_HERO_VIDEO || "/media/hero.mp4";
const VIDEO_MOBILE = process.env.NEXT_PUBLIC_HERO_VIDEO ? null : "/media/hero-mobile.mp4";
const POSTER = "/media/hero-poster.webp";
const WORDS = ["Driven", "by", "data"];
const LETTERS = WORDS.join("").length;

export function Hero() {
  // The poster is the first thing on screen: fetch it ahead of the scripts.
  preload(POSTER, { as: "image", fetchPriority: "high" });
  const reduced = useReducedMotion();
  const video = useRef<HTMLVideoElement>(null);
  const section = useRef<HTMLElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [failed, setFailed] = useState(false);
  const go = useIntroDone(); // the preloader has lifted

  useEffect(() => {
    const v = video.current;
    if (reduced) {
      film.failed(); // nothing to wait for
      return;
    }
    if (!v) return;

    const onPlaying = () => {
      setPlaying(true);
      film.playing();
    };
    const onError = () => {
      setFailed(true);
      film.failed();
    };
    v.addEventListener("playing", onPlaying);
    v.addEventListener("error", onError);
    v.querySelector("source")?.addEventListener("error", onError);
    if (v.error || v.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) onError();
    else if (!v.paused && v.readyState > 2) onPlaying(); // autoplay beat hydration
    v.play().catch(() => {}); // muted autoplay; the browser may still say no

    // pause while off-screen
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) v.play().catch(() => {});
        else v.pause();
      },
      { threshold: 0.05 },
    );
    if (section.current) io.observe(section.current);

    // "Enter with sound" on the preloader (a click, so browsers allow audio)
    const onSound = () => {
      v.muted = false;
      setMuted(false);
      v.play().catch(() => {});
    };
    window.addEventListener("film:sound", onSound);

    return () => {
      v.removeEventListener("playing", onPlaying);
      v.removeEventListener("error", onError);
      io.disconnect();
      window.removeEventListener("film:sound", onSound);
    };
  }, [reduced]);

  const toggleSound = () => {
    const v = video.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
    if (!v.muted) v.play().catch(() => {});
  };

  return (
    <section id="top" ref={section} className="relative h-[100svh] min-h-[560px] p-2 md:p-3">
      <div className="carbon relative h-full overflow-hidden rounded-[18px]">
        {/* Poster: shows until the film is playing, and stays if it can't load */}
        <div aria-hidden className="absolute inset-0">
          <div
            className="absolute inset-0 scale-[1.02] bg-cover bg-center opacity-60"
            style={{ backgroundImage: `url(${POSTER})` }}
          />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_70%_30%,rgba(212,0,0,0.35),transparent_60%)]" />
          <div className="absolute -left-[10%] bottom-[12%] h-[22%] w-[55%] -skew-x-[28deg] bg-rosso/90" />
          <div className="absolute -left-[10%] bottom-[8%] h-[3%] w-[40%] -skew-x-[28deg] bg-paper/80" />
          <span className="headline absolute -right-[4%] -top-[8%] text-[60vh] text-transparent [-webkit-text-stroke:2px_rgba(245,243,239,0.08)]">
            13
          </span>
        </div>

        {!reduced && !failed && (
          <video
            ref={video}
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            poster={POSTER}
            disablePictureInPicture
            aria-hidden
            tabIndex={-1}
            className={`absolute inset-0 h-full w-full scale-[1.02] object-cover transition-opacity duration-1000 ${
              playing ? "opacity-100" : "opacity-0"
            }`}
          >
            {VIDEO_MOBILE && <source src={VIDEO_MOBILE} type="video/mp4" media="(max-width: 767px)" />}
            <source src={VIDEO_SRC} type="video/mp4" />
          </video>
        )}

        {/* legibility wash */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/45 via-black/10 to-black/55" />

        {/* Headline */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center text-paper">
          <h1 className="headline flex flex-wrap justify-center gap-x-[0.16em] text-[clamp(4rem,19vw,7rem)] md:text-[8.5vw] !font-semibold drop-shadow-[0_4px_30px_rgba(0,0,0,0.35)]">
            <span className="sr-only">{profile.name} — </span>
            <span className="sr-only">{WORDS.join(" ")}</span>
            {WORDS.map((w, wi) => (
              <span key={w} aria-hidden className="inline-flex">
                {[...w].map((ch, ci) => {
                  // each letter rises out of its own mask, slightly out of order
                  const i = WORDS.slice(0, wi).join("").length + ci;
                  const order = (i * 7) % LETTERS;
                  return (
                    <span key={ci} className="inline-block overflow-hidden pb-[0.04em]">
                      <motion.span
                        className="inline-block"
                        initial={{ y: "110%" }}
                        animate={go ? { y: "0%" } : {}}
                        transition={{
                          duration: 0.75,
                          delay: 0.3 + i * 0.035 + (order / LETTERS) * 0.22,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                      >
                        {ch}
                      </motion.span>
                    </span>
                  );
                })}
              </span>
            ))}
          </h1>
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={go ? { opacity: 1, y: 0 } : {}}
            transition={{ delay: 1.15, duration: 0.6 }}
            className="mt-6 font-mono text-sm font-semibold uppercase tracking-[0.18em] text-paper drop-shadow-[0_2px_12px_rgba(0,0,0,0.6)] md:mt-8 md:text-xl"
          >
            {profile.name} · #{profile.number} · {profile.role}
          </motion.p>
        </div>

        {/* Scroll cue */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={go ? { opacity: 1 } : {}}
          transition={{ delay: 1.5, duration: 0.8 }}
          className="pointer-events-none absolute inset-x-0 bottom-8 flex flex-col items-center gap-3 text-paper md:bottom-10"
        >
          <span className="label">Scroll to explore</span>
          <span className="scroll-cue block h-14 w-px bg-paper/80" />
        </motion.div>

        {/* Sound toggle for the film */}
        {playing && (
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
            <span aria-hidden className="text-base leading-none">
              +
            </span>
            Meet the engineer
          </a>
        </div>
      </div>
    </section>
  );
}
