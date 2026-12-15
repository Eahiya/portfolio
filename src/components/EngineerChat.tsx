"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useIntroDone, useSectionInView } from "@/lib/hooks";
import { sound } from "@/lib/sound";

type Msg = { role: "user" | "assistant"; content: string; offline?: string };
type Status = { live: boolean | null; reason?: string };

const SUGGESTIONS = [
  "What's his best project?",
  "Does he know SQL?",
  "Is he open to internships?",
  "Tell me about the telemetry platform",
];

export function EngineerChat() {
  const introDone = useIntroDone();
  const in3d = useSectionInView("sculpture", 0.05);
  const onHero = useSectionInView("top", 0.3);
  const inGame = in3d || onHero;
  const [open, setOpen] = useState(false);
  // Phones: tuck the button away while scrolling down so it doesn't cover text and links; back on scroll up.
  const [tucked, setTucked] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - last) < 12) return;
      setTucked(y > last && y > 200 && window.innerWidth < 768);
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const [msgs, setMsgs] = useState<Msg[]>([
    {
      role: "assistant",
      content: "Radio check. I'm Eahiya's race engineer — ask me anything about his projects, skills or experience.",
    },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>({ live: null });
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [msgs]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
    const onOpen = () => setOpen(true);
    window.addEventListener("engineer:open", onOpen);
    return () => window.removeEventListener("engineer:open", onOpen);
  }, [open]);

  const ask = async (q: string) => {
    q = q.trim();
    if (!q || busy) return;
    sound.unlock();
    sound.radio();
    const history = [...msgs.filter((m, i) => i > 0), { role: "user" as const, content: q }];
    setMsgs((m) => [...m, { role: "user", content: q }, { role: "assistant", content: "" }]);
    setInput("");
    setBusy(true);
    let offlineReason: string | undefined;
    try {
      const res = await fetch("/api/engineer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history.map(({ role, content }) => ({ role, content })) }),
      });
      if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const ev = JSON.parse(line);
          if (ev.type === "status") {
            setStatus({ live: ev.live, reason: ev.reason });
            if (!ev.live) offlineReason = ev.reason;
          } else if (ev.type === "text") {
            setMsgs((m) => {
              const copy = [...m];
              const last = copy[copy.length - 1];
              copy[copy.length - 1] = { ...last, content: last.content + ev.text, offline: offlineReason };
              return copy;
            });
          }
        }
      }
    } catch (e) {
      const reason = `Couldn't reach the engineer endpoint (${e instanceof Error ? e.message : "network error"}).`;
      setStatus({ live: false, reason });
      setMsgs((m) => {
        const copy = [...m];
        copy[copy.length - 1] = {
          role: "assistant",
          content: "Signal lost. Email Eahiya directly at eahiyaazad@gmail.com, or scroll to the contact section.",
          offline: reason,
        };
        return copy;
      });
    } finally {
      setBusy(false);
      sound.radio();
    }
  };

  return (
    <>
      <motion.button
        initial={{ opacity: 0, y: 30 }}
        animate={introDone && ((!inGame && !tucked) || open) ? { opacity: 1, y: 0 } : { opacity: 0, y: 30 }}
        style={{ pointerEvents: introDone && ((!inGame && !tucked) || open) ? "auto" : "none" }}
        onClick={() => {
          setOpen((o) => !o);
          sound.unlock();
          sound.tick();
        }}
        className="fixed bottom-4 left-4 z-40 flex items-center gap-3 rounded-full bg-carbon p-2.5 text-paper sm:pr-5 shadow-2xl ring-1 ring-line-carbon transition hover:bg-rosso"
        aria-label="Race engineer: ask me about Eahiya"
        aria-expanded={open}
        aria-controls="engineer-panel"
      >
        <span className="relative grid h-9 w-9 place-items-center rounded-full bg-rosso">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
            <path d="M4 14v-2a8 8 0 0 1 16 0v2" />
            <rect x="2" y="14" width="5" height="7" rx="1.5" />
            <rect x="17" y="14" width="5" height="7" rx="1.5" />
          </svg>
          <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 animate-pulse rounded-full bg-green ring-2 ring-carbon" />
        </span>
        <span className="hidden text-left leading-tight sm:block">
          <span className="block text-sm font-bold uppercase tracking-wide">Race engineer</span>
          <span className="hidden font-mono text-[10px] uppercase tracking-[0.16em] text-on-carbon-muted sm:block">
            Ask me about Eahiya
          </span>
        </span>
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            id="engineer-panel"
            role="dialog"
            aria-label="Race engineer chat"
            initial={{ opacity: 0, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 300, damping: 28 }}
            className="carbon fixed bottom-20 left-4 z-50 flex h-[min(560px,calc(100vh-7rem))] w-[min(400px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-line-carbon shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-line-carbon px-4 py-3">
              <div>
                <p className="font-bold uppercase tracking-wide text-paper">Race engineer</p>
                <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em]">
                  <span
                    className={`h-2 w-2 rounded-full ${status.live === false ? "bg-rosso" : status.live ? "bg-green" : "bg-yellow"}`}
                  />
                  <span className={status.live === false ? "text-rosso" : "text-on-carbon-muted"}>
                    {status.live === false
                      ? "Offline mode · AI unavailable"
                      : status.live
                        ? "Live · Claude AI"
                        : "Standing by"}
                  </span>
                </p>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="text-2xl leading-none text-on-carbon-muted hover:text-paper"
                aria-label="Close chat"
              >
                ×
              </button>
            </div>

            {status.live === false && status.reason && (
              <div
                className="border-b border-rosso/40 bg-rosso/15 px-4 py-2 font-mono text-[11px] leading-relaxed text-paper"
                role="alert"
              >
                ⚠ {status.reason} Answering from the built-in timing sheets instead.
              </div>
            )}

            <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
              {msgs.map((m, i) => (
                <div key={i} className={m.role === "user" ? "flex justify-end" : ""}>
                  <div
                    className={`max-w-[88%] whitespace-pre-wrap rounded-xl px-3.5 py-2.5 text-sm leading-relaxed ${
                      m.role === "user" ? "bg-rosso text-paper" : "bg-carbon-3 text-paper"
                    }`}
                  >
                    {m.role === "assistant" && (
                      <span className="mb-1 block font-mono text-[10px] uppercase tracking-[0.18em] text-rosso">
                        Radio ▸
                      </span>
                    )}
                    {m.content ||
                      (busy && i === msgs.length - 1 ? (
                        <span className="animate-pulse text-on-carbon-muted">transmitting…</span>
                      ) : null)}
                  </div>
                </div>
              ))}
            </div>

            {msgs.length <= 2 && (
              <div className="flex flex-wrap gap-1.5 px-4 pb-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => ask(s)}
                    className="rounded-full border border-line-carbon px-3 py-1 text-xs text-on-carbon-muted transition hover:border-rosso hover:text-paper"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void ask(input);
              }}
              className="flex gap-2 border-t border-line-carbon p-3"
            >
              <input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                maxLength={800}
                placeholder="Ask about projects, skills…"
                className="min-w-0 flex-1 rounded-lg border border-line-carbon bg-carbon-2 px-3 py-2.5 text-sm text-paper outline-none placeholder:text-on-carbon-muted focus:border-rosso"
                aria-label="Your question"
              />
              <button
                disabled={busy || !input.trim()}
                className="rounded-lg bg-rosso px-4 text-sm font-bold uppercase text-paper disabled:opacity-40"
              >
                Send
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
