"use server";

import { profile } from "@/data/profile";

export type ContactState = { status: "idle" | "ok" | "error"; message: string };

const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

// Sends the message via Resend (https://resend.com).
// Requires RESEND_API_KEY. Optional: CONTACT_TO_EMAIL, CONTACT_FROM_EMAIL.
export async function sendMessage(_prev: ContactState, form: FormData): Promise<ContactState> {
  // Honeypot — bots fill every field.
  if (String(form.get("company") ?? "").trim()) return { status: "ok", message: "Message received." };

  const name = String(form.get("name") ?? "").trim().slice(0, 100);
  const email = String(form.get("email") ?? "").trim().slice(0, 200);
  const subject = String(form.get("subject") ?? "").trim().slice(0, 150);
  const message = String(form.get("message") ?? "").trim().slice(0, 5000);

  if (!name || !email || !message) return { status: "error", message: "Name, email and message are required." };
  if (!isEmail(email)) return { status: "error", message: "That email address doesn't look right." };
  if (message.length < 10) return { status: "error", message: "Message is a little short — add some detail?" };

  const key = process.env.RESEND_API_KEY;
  if (!key) {
    return {
      status: "error",
      message: `The form isn't connected yet — please email ${profile.email} directly.`,
    };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.CONTACT_FROM_EMAIL ?? "Portfolio <onboarding@resend.dev>",
        to: [process.env.CONTACT_TO_EMAIL ?? profile.email],
        reply_to: email,
        subject: `[Portfolio] ${subject || "New message"} — ${name}`,
        text: `From: ${name} <${email}>\n\n${message}`,
      }),
    });
    if (!res.ok) throw new Error(String(res.status));
    return { status: "ok", message: "Copy that — message received. I'll get back to you soon." };
  } catch {
    return { status: "error", message: `Couldn't send right now — please email ${profile.email}.` };
  }
}
