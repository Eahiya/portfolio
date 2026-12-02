import Anthropic from "@anthropic-ai/sdk";
import { SYSTEM_PROMPT, fallbackAnswer } from "@/lib/knowledge";

// The Race Engineer: answers questions about Eahiya with Claude.
// Response is newline-delimited JSON:
//   {"type":"status","live":true}                         — Claude is answering
//   {"type":"status","live":false,"reason":"…","code":"…"} — API unavailable; why
//   {"type":"text","text":"…"}                            — answer chunks
// If the API key is missing, invalid, expired or out of credit, the engineer
// says so AND still answers from the built-in knowledge base.

const MODEL = process.env.ENGINEER_MODEL ?? "claude-opus-5-5";
const MAX_HISTORY = 10;
const MAX_CHARS = 800;

// Basic per-IP rate limit to protect the API bill (per server instance).
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now();
  const arr = (hits.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
  arr.push(now);
  hits.set(ip, arr);
  return arr.length > 25;
}

type Msg = { role: "user" | "assistant"; content: string };

function explain(err: unknown): { code: string; reason: string } {
  if (err instanceof Anthropic.AuthenticationError)
    return { code: "invalid_key", reason: "The Anthropic API key is invalid or has expired (401)." };
  if (err instanceof Anthropic.PermissionDeniedError)
    return { code: "forbidden", reason: "The API key doesn't have permission to use this model (403)." };
  if (err instanceof Anthropic.RateLimitError)
    return { code: "rate_limited", reason: "The API is rate-limiting requests right now (429)." };
  if (err instanceof Anthropic.APIConnectionError)
    return { code: "unreachable", reason: "The server couldn't reach the Anthropic API." };
  if (err instanceof Anthropic.APIError) {
    if (err.status === 402) return { code: "billing", reason: "The API account is out of credit (402)." };
    if (err.status === 404) return { code: "model", reason: `The model "${MODEL}" isn't available to this API key (404).` };
    if ((err.status ?? 0) >= 500) return { code: "overloaded", reason: `The API is having trouble right now (${err.status}).` };
    return { code: "api_error", reason: `The API returned an error (${err.status ?? "unknown"}).` };
  }
  return { code: "unknown", reason: "Something went wrong talking to the AI." };
}

export async function POST(req: Request) {
  let messages: Msg[] = [];
  try {
    const body = await req.json();
    messages = (Array.isArray(body?.messages) ? body.messages : [])
      .filter((m: Msg) => (m?.role === "user" || m?.role === "assistant") && typeof m.content === "string" && m.content.trim())
      .slice(-MAX_HISTORY)
      .map((m: Msg) => ({ role: m.role, content: m.content.slice(0, MAX_CHARS) }));
  } catch {}
  while (messages.length && messages[0].role !== "user") messages.shift();
  const question = [...messages].reverse().find((m) => m.role === "user")?.content ?? "";

  const enc = new TextEncoder();
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";

  const stream = new ReadableStream({
    async start(controller) {
      const send = (o: object) => controller.enqueue(enc.encode(JSON.stringify(o) + "\n"));
      const offline = (code: string, reason: string) => {
        send({ type: "status", live: false, code, reason });
        send({ type: "text", text: fallbackAnswer(question) });
      };

      try {
        if (!question) {
          send({ type: "status", live: false, code: "empty", reason: "No question received." });
          send({ type: "text", text: "Radio check — I didn't catch a question. Ask me anything about Eahiya." });
          return;
        }
        if (!process.env.ANTHROPIC_API_KEY) {
          offline("missing_key", "No Anthropic API key is configured on this site (ANTHROPIC_API_KEY is missing).");
          return;
        }
        if (limited(ip)) {
          offline("site_limit", "You've hit this site's question limit for now — try again in a few minutes.");
          return;
        }

        const client = new Anthropic();
        let started = false;
        try {
          const s = client.beta.messages.stream({
            model: MODEL,
            max_tokens: 1024,
            betas: ["server-side-fallback-2026-07-01"],
            fallbacks: "default",
            output_config: { effort: "low" },
            system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
            messages,
          });
          for await (const ev of s) {
            if (!started) {
              send({ type: "status", live: true });
              started = true;
            }
            if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") send({ type: "text", text: ev.delta.text });
          }
          const final = await s.finalMessage();
          if (final.stop_reason === "refusal") send({ type: "text", text: "\n\n(That's one I can't answer — try asking about Eahiya's projects, skills or experience.)" });
          else if (final.stop_reason === "max_tokens") send({ type: "text", text: "…" });
        } catch (err) {
          const { code, reason } = explain(err);
          console.error("[engineer]", code, err instanceof Error ? err.message : err);
          if (started) {
            send({ type: "status", live: false, code, reason });
            send({ type: "text", text: "\n\n— Signal lost mid-answer. From the timing sheets: " + fallbackAnswer(question) });
          } else offline(code, reason);
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}
