<div align="center">

# Eahiya A — Portfolio `#13`

**A Formula 1-inspired portfolio for an AI/ML engineer and data scientist.**
Physics-based telemetry simulation · an interactive race-strategy optimiser · live GitHub timing.

![Next.js](https://img.shields.io/badge/Next.js_16-141417?style=flat-square&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React_19-141417?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-141417?style=flat-square&logo=typescript&logoColor=3178C6)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_4-141417?style=flat-square&logo=tailwindcss&logoColor=38BDF8)
![Motion](https://img.shields.io/badge/Motion-D40000?style=flat-square)
![Vercel](https://img.shields.io/badge/Deploy-Vercel-141417?style=flat-square&logo=vercel)

![Hero — lights out](docs/hero.png)

</div>

---

## Overview

This portfolio presents my work through the lens of a Formula 1 race weekend. The theme reflects what I do: motorsport is the most data-dense sport there is, and my headline projects are race-telemetry analytics and ML-driven pit strategy.

The site does more than describe data work. It runs some in the browser: a lap of telemetry simulated from first principles, and a strategy optimiser that searches every legal pit plan in real time.

| Section | What it shows |
|---|---|
| **Lights Out** (hero) | An animated five-light start sequence, a driver card and headline stats |
| **Driver Profile** | Background, education and a spec sheet |
| **Data Lab** | A physics-based telemetry simulation with a track map and scrubbable charts |
| **Pit Wall** | Skills shown as telemetry channels |
| **The Garage** | Projects shown as car setup sheets |
| **Beat the Strategist** | An interactive pit-strategy game and a reaction-time start test |
| **Season Review** | An awards podium, the certification classification and a timeline |
| **Live Timing** | GitHub stats pulled from the GitHub API and refreshed hourly |
| **Team Radio** | Contact details, a working contact form and a resume download |

---

## Highlights

### Data Lab: telemetry from first principles

![Data Lab](docs/data-lab.png)

A fictional 4 km circuit, *Circuito 13*, is generated and driven entirely in the browser (`src/lib/telemetry.ts`):

1. **Geometry:** straights and corners (with angle and radius) are integrated into an x/y track at 5 m resolution. The closing error is spread across the lap so the loop closes.
2. **Grip limit:** each point's speed ceiling comes from the lateral-grip equation, `v = √(a_lat · r)`.
3. **Forward pass:** traction-limited acceleration that falls off with speed to model drag.
4. **Backward pass:** a braking limit, so the car slows down before each corner.
5. **Channels:** speed, throttle, brake, gear and elapsed time, plus sector splits and the apex speed of each corner.

Visitors can scrub through the lap by hovering or dragging over the charts. The car on the track map and the HUD follow in sync.

### Beat the Strategist: interactive optimiser

![Strategy Lab](docs/strategy.png)

A 52-lap race with a 21.5 s pit loss and a rule that two different compounds must be used (`src/lib/strategy.ts`):

- **Lap-time model:** base pace + compound offset + linear degradation + a non-linear tyre "cliff" − fuel burn.
- **Optimiser:** brute-forces every legal 1-stop and 2-stop plan (about 20,000 candidates) to find the fastest race.
- **Feedback:** visitors build their own plan and see their gap to the optimal plan, a lap-time chart and a team-radio verdict.

A bonus reaction test reproduces the start-light sequence with a random hold time and jump-start detection.

### The Garage

![The Garage](docs/garage.png)

---

## Design system: 70 / 30 / 10

The colors follow the 60-30-10 principle (here 70 / 30 / 10). Every color is a CSS token in `src/app/globals.css`:

| Share | Token | Value | Role |
|---|---|---|---|
| **70%** | `--paper` | `#F5F3EF` | Canvas and large surfaces |
| **30%** | `--carbon` | `#141417` | Text, dark carbon-fibre panels, structure |
| **10%** | `--rosso` | `#D40000` | Accent only: CTAs, highlights, live signals |

Purple, green and yellow appear **only** where they carry meaning in the data (sectors, throttle, tyres), never as decoration.

- **Typography:** Titillium Web for display and body text, JetBrains Mono for timing and data.
- **Accessibility:** semantic landmarks, keyboard-operable controls, `aria-live` feedback, and support for `prefers-reduced-motion`.
- **Ready for dark mode:** components use only tokens, so dark mode means redefining the variables under `:root[data-theme="dark"]`.

---

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router, Cache Components) |
| UI | React 19, TypeScript, Tailwind CSS 4 |
| Animation | Motion (Framer Motion) |
| Data | GitHub REST API, cached with `"use cache"` + `cacheLife("hours")` |
| Contact | Server Action + Resend API, with validation and a honeypot spam trap |
| Charts | Hand-built SVG (no chart library) |
| Hosting | Vercel |

---

## Project structure

```
src/
├── app/
│   ├── layout.tsx         # fonts, metadata
│   ├── page.tsx           # section composition
│   ├── actions.ts         # contact form server action (Resend)
│   └── globals.css        # design tokens (70/30/10)
├── components/            # one component per section
│   ├── Hero.tsx  Profile.tsx  DataLab.tsx  PitWall.tsx
│   ├── Garage.tsx  StrategyLab.tsx  ReactionTest.tsx
│   ├── Season.tsx  GithubStats.tsx  Contact.tsx  Footer.tsx
│   └── Nav.tsx  ui.tsx
├── data/
│   └── profile.ts         # all content: projects, skills, awards, links
└── lib/
    ├── telemetry.ts       # track + lap physics simulation
    ├── strategy.ts        # tyre model + strategy optimiser
    └── github.ts          # cached GitHub stats
```

---

## Getting started

**Prerequisites:** Node.js 22 or later.

```bash
git clone https://github.com/Eahiya/portfolio.git
cd portfolio
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

| Script | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint |

### Environment variables (all optional)

Create `.env.local`:

```bash
RESEND_API_KEY=       # enables the contact form (resend.com)
CONTACT_TO_EMAIL=     # inbox for messages (defaults to the email in profile.ts)
CONTACT_FROM_EMAIL=   # verified sender (defaults to onboarding@resend.dev)
GITHUB_TOKEN=         # raises the GitHub API rate limit; no scopes needed
```

Without `RESEND_API_KEY`, the form shows a friendly message asking visitors to email directly. Without `GITHUB_TOKEN`, the stats use the public, unauthenticated rate limit, which is fine with hourly caching.

---

## Editing content

All content lives in **`src/data/profile.ts`**, so updating the site never means touching components. For example, to add a project's links:

```ts
{
  slug: "pit-strategy",
  name: "F1 Optimal Pit Strategy Predictor",
  // ...
  live: "https://your-app.vercel.app",
  repo: "https://github.com/Eahiya/your-repo",
}
```

---

## Deployment

1. Import this repository at [vercel.com/new](https://vercel.com/new).
2. Add the environment variables above in **Project → Settings → Environment Variables**.
3. Deploy. Every push to `main` redeploys automatically.

---

## About me

**Eahiya A**: B.E. Computer Science & Engineering (AI & ML), Sri Krishna College of Technology, Coimbatore.
Seeking **Data Analyst, Data Science and Machine Learning internships**.

[LinkedIn](https://www.linkedin.com/in/eahiya-azad) · [GitHub](https://github.com/Eahiya) · [Email](mailto:eahiyaazad@gmail.com)

---

<sub>Independent personal project. The design is inspired by Formula 1; it is not affiliated with, endorsed by or connected to Formula 1, the FIA or any team. All telemetry and strategy data on the site is simulated.</sub>
