"use client";

import { useActionState } from "react";
import { sendMessage, type ContactState } from "@/app/actions";
import { profile } from "@/data/profile";
import { Reveal, SectionHeader } from "./ui";

const channels = [
  { k: "Email", v: profile.email, href: `mailto:${profile.email}` },
  { k: "Phone", v: profile.phone, href: `tel:${profile.phone.replace(/\s/g, "")}` },
  { k: "LinkedIn", v: "in/eahiya-azad", href: profile.linkedin },
  { k: "GitHub", v: "@Eahiya", href: profile.github },
  { k: "Base", v: profile.location },
];

const field =
  "mt-1.5 w-full rounded-md border border-line bg-paper px-4 py-3 text-base outline-none transition placeholder:text-ink-faint focus:border-carbon focus:ring-2 focus:ring-rosso-soft";

export function Contact() {
  const [state, action, pending] = useActionState<ContactState, FormData>(sendMessage, {
    status: "idle",
    message: "",
  });

  return (
    <section id="contact" className="mx-auto max-w-7xl px-4 py-24 md:px-8 md:py-32">
      <SectionHeader
        sector="S3"
        index="08"
        kicker="Team radio"
        title="Box, box. Let's talk."
        intro={`Open to ${profile.seeking}. Messages go straight to my inbox.`}
      />
      <div className="grid gap-10 lg:grid-cols-[1fr_1.3fr]">
        <Reveal>
          <ul className="overflow-hidden rounded-xl border border-line">
            {channels.map((c) => (
              <li key={c.k} className="border-t border-line first:border-0">
                {c.href ? (
                  <a
                    href={c.href}
                    target={c.href.startsWith("http") ? "_blank" : undefined}
                    rel="noreferrer"
                    className="group flex items-center justify-between gap-4 px-5 py-4 transition hover:bg-carbon hover:text-paper"
                  >
                    <span className="font-mono text-xs uppercase tracking-[0.16em] text-ink-muted group-hover:text-on-carbon-muted">{c.k}</span>
                    <span className="truncate font-semibold">
                      {c.v} <span className="text-rosso">→</span>
                    </span>
                  </a>
                ) : (
                  <div className="flex items-center justify-between gap-4 px-5 py-4">
                    <span className="font-mono text-xs uppercase tracking-[0.16em] text-ink-muted">{c.k}</span>
                    <span className="font-semibold">{c.v}</span>
                  </div>
                )}
              </li>
            ))}
          </ul>
          <a
            href={profile.resume}
            download
            className="mt-4 flex items-center justify-between rounded-xl bg-rosso px-5 py-4 font-bold uppercase tracking-wide text-paper transition hover:bg-rosso-deep"
          >
            Download resume (PDF) <span>↓</span>
          </a>
        </Reveal>

        <Reveal delay={0.08}>
          <form action={action} className="rounded-xl border border-line bg-paper p-6 md:p-8">
            <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.18em] text-ink-muted">
              <span className="h-2 w-2 animate-pulse rounded-full bg-rosso" /> Channel open
            </div>
            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <label className="block text-sm font-semibold">
                Name
                <input name="name" required autoComplete="name" className={field} placeholder="Your name" />
              </label>
              <label className="block text-sm font-semibold">
                Email
                <input name="email" type="email" required autoComplete="email" className={field} placeholder="you@company.com" />
              </label>
            </div>
            <label className="mt-5 block text-sm font-semibold">
              Subject
              <input name="subject" className={field} placeholder="Internship opportunity, collaboration…" />
            </label>
            <label className="mt-5 block text-sm font-semibold">
              Message
              <textarea name="message" required rows={5} className={`${field} resize-y`} placeholder="What's the plan?" />
            </label>
            {/* honeypot */}
            <input name="company" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
            <div className="mt-6 flex flex-wrap items-center gap-4">
              <button
                type="submit"
                disabled={pending}
                className="rounded-md bg-carbon px-6 py-3.5 font-bold uppercase tracking-wide text-paper transition hover:bg-rosso disabled:opacity-60"
              >
                {pending ? "Transmitting…" : "Send message →"}
              </button>
              {state.message && (
                <p
                  role="status"
                  className={`text-sm font-semibold ${state.status === "ok" ? "text-green" : "text-rosso"}`}
                >
                  {state.message}
                </p>
              )}
            </div>
          </form>
        </Reveal>
      </div>
    </section>
  );
}
