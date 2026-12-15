"use client";

import { useActionState, useState, type FormEvent } from "react";
import { sendMessage, type ContactFields, type ContactState } from "@/app/actions";
import { profile } from "@/data/profile";
import { Reveal, SectionHeader } from "./ui";

const channels = [
  { k: "Email", v: profile.email, href: `mailto:${profile.email}` },
  { k: "LinkedIn", v: "in/eahiya-azad", href: profile.linkedin },
  { k: "GitHub", v: "@Eahiya", href: profile.github },
  { k: "Base", v: profile.location },
];

const field =
  "mt-1.5 w-full rounded-md border border-line bg-paper px-4 py-3 text-base outline-none transition placeholder:text-ink-faint focus:border-carbon focus:ring-2 focus:ring-rosso-soft";

const mailto = (f: ContactFields) =>
  `mailto:${profile.email}?subject=${encodeURIComponent(f.subject || `Hello from ${f.name}`)}&body=${encodeURIComponent(
    `${f.message}\n\n${f.name}\n${f.email}`,
  )}`;

/** Shown when the message can't be sent from the site: send the same text by email, or copy it. */
function EmailFallback({ fields, reason }: { fields: ContactFields; reason: string }) {
  const [copied, setCopied] = useState<"" | "message" | "address">("");
  const copy = async (what: "message" | "address") => {
    const text =
      what === "address"
        ? profile.email
        : `To: ${profile.email}\nSubject: ${fields.subject || `Hello from ${fields.name}`}\n\n${fields.message}\n\n${fields.name}\n${fields.email}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(""), 2500);
    } catch {
      window.prompt("Copy this:", text);
    }
  };
  const btn =
    "rounded-md border border-carbon px-4 py-2.5 text-sm font-bold uppercase tracking-wide transition hover:bg-carbon hover:text-paper";
  return (
    <div role="status" className="mt-6 rounded-lg border-l-4 border-rosso bg-paper-2 p-5">
      <p className="font-semibold">{reason} Your message is still here. Send it by email instead:</p>
      <p className="mt-1 break-all font-mono text-sm text-ink-muted">{profile.email}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <a href={mailto(fields)} className={`${btn} bg-carbon text-paper hover:bg-rosso hover:border-rosso`}>
          Open in email app →
        </a>
        <button type="button" onClick={() => copy("message")} className={btn}>
          {copied === "message" ? "Copied ✓" : "Copy message"}
        </button>
        <button type="button" onClick={() => copy("address")} className={btn}>
          {copied === "address" ? "Copied ✓" : "Copy address"}
        </button>
      </div>
    </div>
  );
}

/** `ready` is false until RESEND_API_KEY is set: the form then goes straight to the email fallback. */
export function Contact({ ready }: { ready: boolean }) {
  const [state, action, pending] = useActionState<ContactState, FormData>(sendMessage, {
    status: "idle",
    message: "",
  });
  const [offline, setOffline] = useState<ContactFields | null>(null);
  const fields = offline ?? state.fields;
  const fallback = offline ? "The form isn't connected yet." : state.status === "fallback" ? state.message : "";

  const sendLocally = (e: FormEvent<HTMLFormElement>) => {
    if (ready) return;
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (String(f.get("company") ?? "")) return;
    const get = (k: string) => String(f.get(k) ?? "").trim();
    setOffline({ name: get("name"), email: get("email"), subject: get("subject"), message: get("message") });
  };

  return (
    <section id="contact" className="mx-auto max-w-7xl px-4 py-24 md:px-8 md:py-32">
      <SectionHeader
        sector="S3"
        index="09"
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
          <form action={action} onSubmit={sendLocally} className="rounded-xl border border-line bg-paper p-6 md:p-8">
            <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.18em] text-ink-muted">
              <span className="h-2 w-2 animate-pulse rounded-full bg-rosso" /> Channel open
            </div>
            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <label className="block text-sm font-semibold">
                Name
                <input name="name" defaultValue={fields?.name} required autoComplete="name" className={field} placeholder="Your name" />
              </label>
              <label className="block text-sm font-semibold">
                Email
                <input name="email" defaultValue={fields?.email} type="email" required autoComplete="email" className={field} placeholder="you@company.com" />
              </label>
            </div>
            <label className="mt-5 block text-sm font-semibold">
              Subject
              <input name="subject" defaultValue={fields?.subject} className={field} placeholder="Internship opportunity, collaboration…" />
            </label>
            <label className="mt-5 block text-sm font-semibold">
              Message
              <textarea name="message" defaultValue={fields?.message} minLength={10} required rows={5} className={`${field} resize-y`} placeholder="What's the plan?" />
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
              {state.message && state.status !== "fallback" && (
                <p
                  role="status"
                  className={`text-sm font-semibold ${state.status === "ok" ? "text-green" : "text-rosso"}`}
                >
                  {state.message}
                </p>
              )}
            </div>
            {fields && fallback && <EmailFallback fields={fields} reason={fallback} />}
          </form>
        </Reveal>
      </div>
    </section>
  );
}
