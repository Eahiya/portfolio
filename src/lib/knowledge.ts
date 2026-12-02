import { certifications, otherAwards, podium, profile, projects, skillGroups, timeline } from "@/data/profile";

// Everything the race engineer knows. Built from the same data as the site,
// so editing profile.ts updates both.

export function knowledgeText() {
  const proj = projects
    .map((p) => `- ${p.name} (${p.date}, ${p.category}): ${p.summary} ${p.bullets.join(" ")} Stack: ${p.stack.join(", ")}. Key metric: ${p.metric.value} ${p.metric.label}.`)
    .join("\n");
  const skills = skillGroups.map((g) => `- ${g.name}: ${g.skills.map((s) => s.name).join(", ")}`).join("\n");
  const edu = timeline.map((t) => `- ${t.title}, ${t.org} (${t.date}) — ${t.detail}`).join("\n");
  const certs = certifications.map((c) => `- ${c.name} — ${c.issuer}${c.date ? ` (${c.date})` : ""}`).join("\n");
  const awards = [...podium.map((p) => `${p.title}: ${p.detail}`), ...otherAwards].map((a) => `- ${a}`).join("\n");
  return `NAME: ${profile.name} (race number #${profile.number})
ROLE: ${profile.role}
LOCATION: ${profile.location}
SEEKING: ${profile.seeking}
CONTACT: email ${profile.email} · LinkedIn ${profile.linkedin} · GitHub ${profile.github}
LANGUAGES SPOKEN: ${profile.languages.join(", ")}
SUMMARY: ${profile.summary}

EDUCATION:
${edu}

PROJECTS:
${proj}

SKILLS:
${skills}

CERTIFICATIONS:
${certs}

AWARDS & LEADERSHIP:
${awards}`;
}

export const SYSTEM_PROMPT = `You are "the Race Engineer" on the Formula 1-inspired portfolio website of Eahiya A (#13), an AI & ML engineering student. Visitors — usually recruiters, hiring managers and fellow engineers — ask you about Eahiya.

Answer only from the facts below. If something isn't covered (salary, private life, opinions he hasn't stated, availability dates), say you don't have that on the timing screens and suggest contacting Eahiya directly at ${profile.email}. Never invent projects, employers, numbers or links.

Style: speak like a calm, sharp F1 race engineer on team radio — a light touch of racing flavour (one phrase at most), but professional and clear above all. Keep answers short: 2–5 sentences, or a few bullet points for lists. Plain text only; no markdown headings. Refer to Eahiya in the third person.

FACTS:
${knowledgeText()}`;

// ---- offline fallback --------------------------------------------------
// Used when the API key is missing/expired/out of credit, so the engineer
// always answers something useful.

type Intent = { keys: string[]; answer: () => string };

const list = (xs: string[]) => xs.map((x) => `• ${x}`).join("\n");

const intents: Intent[] = [
  {
    keys: ["contact", "email", "reach", "hire", "linkedin", "phone", "get in touch"],
    answer: () => `Box, box — the fastest way to reach Eahiya is ${profile.email}. He's also on LinkedIn (${profile.linkedin}) and GitHub (${profile.github}), or you can use the contact form at the bottom of this page.`,
  },
  {
    keys: ["project", "built", "build", "portfolio", "work", "best"],
    answer: () => `Headline builds:\n${list(projects.slice(0, 4).map((p) => `${p.name} — ${p.summary}`))}\nThe Telemetry Intelligence Platform (47M data points per race) is the flagship.`,
  },
  {
    keys: ["telemetry", "motorsport", "race data", "overtake"],
    answer: () => {
      const p = projects[0];
      return `${p.name}: ${p.summary} ${p.bullets.join(" ")}`;
    },
  },
  {
    keys: ["pit", "strategy", "xgboost", "random forest"],
    answer: () => {
      const p = projects[1];
      return `${p.name}: ${p.summary} ${p.bullets.join(" ")} Result: ${p.metric.value} ${p.metric.label}.`;
    },
  },
  {
    keys: ["skill", "stack", "tech", "language", "tools", "know"],
    answer: () => `Skills on the pit wall:\n${list(skillGroups.map((g) => `${g.name}: ${g.skills.map((s) => s.name).join(", ")}`))}`,
  },
  {
    keys: ["python", "sql", "pytorch", "pandas", "react", "fastapi", "nlp", "llm"],
    answer: () => `Yes — that's in Eahiya's toolkit. Core stack: Python, SQL, scikit-learn, XGBoost, PyTorch, Pandas/NumPy, NLP & LLMs, FastAPI and React. The Pit Strategy Predictor and ATS Score Checker are good examples of it end to end.`,
  },
  {
    keys: ["education", "college", "university", "degree", "cgpa", "gpa", "study", "school"],
    answer: () => `Eahiya is studying a B.E. in Computer Science & Engineering (AI & ML) at Sri Krishna College of Technology, Coimbatore (Sep 2024 – present), with a CGPA of 8.15/10. Higher secondary: 90.5% at Holy Cross Matriculation HSS, Salem.`,
  },
  {
    keys: ["cert", "course", "ibm", "coursera"],
    answer: () => `Certifications:\n${list(certifications.map((c) => `${c.name} — ${c.issuer}`))}`,
  },
  {
    keys: ["award", "achievement", "hackathon", "sih", "win", "won", "paper", "research", "ncc", "leader"],
    answer: () => `On the podium:\n${list([...podium.map((p) => `${p.title} — ${p.detail}`), ...otherAwards])}`,
  },
  {
    keys: ["intern", "looking", "available", "seeking", "role", "job", "open to"],
    answer: () => `Eahiya is seeking ${profile.seeking}. He builds end to end — data cleaning and EDA through modelling to FastAPI + React deployment. Reach him at ${profile.email}.`,
  },
  {
    keys: ["who", "about", "yourself", "summary", "introduce", "tell me"],
    answer: () => `${profile.name} (#${profile.number}) is an AI & ML engineering student in Coimbatore, India. ${profile.summary}`,
  },
  {
    keys: ["where", "location", "based", "city"],
    answer: () => `Eahiya is based in ${profile.location}.`,
  },
];

export function fallbackAnswer(question: string) {
  const q = question.toLowerCase();
  let best: Intent | null = null;
  let score = 0;
  for (const it of intents) {
    const s = it.keys.reduce((a, k) => a + (q.includes(k) ? k.length : 0), 0);
    if (s > score) {
      score = s;
      best = it;
    }
  }
  if (best) return best.answer();
  return `Copy. I can answer from Eahiya's timing sheets: projects, skills, education, certifications, awards, or how to contact him. Try "What's his best project?" or "Does he know SQL?"`;
}
