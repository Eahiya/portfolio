<div align="center">

# Eahiya A — Portfolio `#13`

**A Formula 1-inspired portfolio for an AI/ML engineer and data scientist.**
A cinematic start sequence · a racing line you drive by scrolling · a 3D telemetry sculpture · a playable 3D hot lap against an optimal ghost · an AI race engineer · physics-based telemetry · live GitHub timing.

![Next.js](https://img.shields.io/badge/Next.js_16-141417?style=flat-square&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React_19-141417?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-141417?style=flat-square&logo=typescript&logoColor=3178C6)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_4-141417?style=flat-square&logo=tailwindcss&logoColor=38BDF8)
![Motion](https://img.shields.io/badge/Motion-D40000?style=flat-square)
![Three.js](https://img.shields.io/badge/three.js-141417?style=flat-square&logo=threedotjs&logoColor=white)
![Vercel](https://img.shields.io/badge/Deploy-Vercel-141417?style=flat-square&logo=vercel)

![Hero — lights out](docs/hero.png)

</div>

---

## Overview

This portfolio presents my work through the lens of a Formula 1 race weekend. The theme reflects what I do: motorsport is the most data-dense sport there is, and my headline projects are race-telemetry analytics and ML-driven pit strategy.

The site does more than describe data work. It runs some in the browser: a lap of telemetry simulated from first principles, a strategy optimiser that searches every legal pit plan in real time, and a driving game that uses the same physics.

**The scroll is the race.** On wide screens a racing line runs down the left edge of the page and a car follows it as you scroll. Every section is a corner (T1–T9). A steering-wheel dashboard shows rev lights, speed and gear driven by how fast you scroll, plus a minimap of the car's position on the circuit.

The layout is editorial: tall condensed headlines, small capitalised labels, grey folder-tab cards with hairline rules, and red livery slabs between sections, all on an off-white page with a faint perspective grid.

| Section | What it shows |
|---|---|
| **Preloader** | On every load: a counter that follows real loading (page, fonts, the film actually playing), five start lights, then "Enter" or "Enter with sound" and a red slab sweeps it away |
| **Opening film** (hero) | A 53-second film, self-hosted, muted and looping (with a sound toggle), under a giant "Driven by data" title. A designed poster shows until it plays, or if the file is missing |
| **The Driver** | A short statement, the portrait and background |
| **Spec sheet** | Folder-tab cards: general info, headline stats (CGPA, marks), results, the #13 helmet in 3D, skills and education |
| **Manifesto** | One sentence that drifts sideways as you scroll, between red slabs (it never pins the page) |
| **Projects** | The career story: one chapter per project with summary, details, key metric and stack |
| **Certifications** | Folder-tab cards, plus other honours |
| **The Paddock** | Divider into the interactive half, with shortcuts to each piece |
| **The Lap, Sculpted** | The same lap in 3D: a wall whose height is speed. Scroll rides along in a chase cam, then pulls out to an orbiting overview |
| **Hot Lap** | A playable 3D lap of Circuito 13 against a ghost car driving the optimal lap |
| **Data Lab** | A physics-based telemetry simulation with a track map and scrubbable charts |
| **Beat the Strategist** | An interactive pit-strategy game and a reaction-time start test |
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

### The #13 helmet, in 3D

The hero helmet is modelled entirely in code (`src/lib/helmet3d.ts`), with no model files:

- **Shell:** proportioned like a closed-face F1 helmet. It has a round crown, a tall face, a rounded chin bar and a flat bottom edge that rises toward the chin.
- **Livery:** painted pixel by pixel into a texture from 3D surface directions. Following F1 convention, stripe bands frame the visor. There's a centre stripe over the crown, #13 roundels on both sides and the name on the lower band.
- **Visor:** a large, near-flush smoked visor with rounded ends and a sun strip across the top, plus chrome side pivots, a rubber seal and a lock button.
- **Finish:** clear-coat paint lit by a studio environment map, with a rubber neck roll along the bottom edge.
- **Behaviour:** it spins in after the start lights, follows the pointer and can be dragged to spin with momentum. The SVG helmet shows until three.js is ready, and stays for devices without WebGL.

### The Lap, Sculpted: telemetry in 3D

![Telemetry sculpture](docs/sculpture.png)

The Data Lab's lap, built in WebGL with three.js (`src/lib/sculpture.ts`):

- **Shape:** a wall runs along the inside of the track. Its height is the car's speed, with a contour line every 20 km/h. Its colour is the driver's input: white for full throttle, grey for lifting and red for braking.
- **Scroll is the throttle:** the first part of the section is a chase cam behind the car, and scrolling drives it around the lap. Keep scrolling and the camera pulls out to an orbiting overview while the car laps in real time.
- **Labels:** each corner is tagged with its apex speed. A live strip shows distance, speed, gear, throttle and brake.
- **Performance:** three.js is downloaded only when the section gets close, and it renders only while on screen. Devices without WebGL get a message instead.

### Hot Lap: drive it yourself

![Hot Lap](docs/hot-lap.png)

The Data Lab's physics become a 3D driving game (`src/components/DriveGame.tsx`, world in `src/lib/race3d.ts`, car in `src/lib/f1car.ts`). Steering is automatic and you work the pedals: hold ↑ / W for throttle, ↓ / S / Space to brake and D for DRS on the straights. Touch screens get on-screen pedals and a DRS button.

- **The car:** a procedural F1 car at real scale: tapered nose and sidepods, three-element front wing, halo, a driver in the #13 helmet livery, an opening DRS flap, steering front wheels and brake discs that glow under heavy braking.
- **The circuit:** built from the lap data. The car follows a racing line that runs outside, apex, outside. Around it:
  - asphalt with a rubbered-in line;
  - kerbs and gravel traps at the corners;
  - barriers with trackside boards and catch fences;
  - grandstands full of fans and a pit building;
  - floodlights, trees and hills under a dusk sky.
  
  3-2-1 boards mark every braking point, signs give each corner's optimal speed, and DRS zones are marked on track.
- **A real start:** five red lights on the gantry, then a random hold before lights out, with the engine revving on the grid.
- **Three cameras:** a chase cam, an onboard T-cam and trackside TV cameras that zoom to follow you. Press C to switch.
- **Racing feel:**
  - sparks off the floor at high speed;
  - tyre smoke when you lock up;
  - gravel dust when you run wide;
  - speed lines, a speed-based field of view, body pitch and roll, and the flashing rain light.
- **Timing:** shift lights and sector splits in F1 colours: purple beats the optimal ghost, green is a personal best, yellow is slower. Your best lap and sectors are saved in the browser.
- **The ghost:** a translucent car drives the optimal lap. It never uses DRS and leaves 5% of grip unused, so it can be beaten. Go more than 5% over a corner's grip limit and you slide wide into the run-off and lose time.
- **Performance:** three.js loads only as the section gets close, and the 3D view renders only while on screen. Devices without WebGL get the original 2D map.

### Engine sound

The engine is synthesised with the Web Audio API, with no audio files (`src/lib/engine-audio.ts`). It models a 1.6 L turbo V6, so it sounds like an F1 car rather than a buzzing tone:

- **Pitch:** rpm comes from speed through an 8-speed gearbox. A V6 fires three times per crank turn, so the note is 600 Hz at 12,000 rpm.
- **Tone:** a custom harmonic waveform, run through distortion, with exhaust noise and a turbo whistle.
- **Gear changes:** upshifts cut the ignition with a crack, and downshifts blip the revs.
- **Lifting off:** lifting at high revs gives overrun crackle.

The engine only plays when the visitor asks for it: the "Start engine" button in the intro and the Hot Lap game. Scrolling the page is silent. The Engine switch in the nav turns it off.

### AI race engineer

![Race engineer](docs/engineer.png)

A chat panel answers questions about my projects, skills and experience, using Claude through the Anthropic API (`src/app/api/engineer/route.ts`). Answers stream in over newline-delimited JSON and come only from the facts in `src/data/profile.ts`.

**It always answers.** If the API key is missing, invalid or expired, out of credit, rate-limited or unreachable, the panel says exactly what went wrong in a red banner. It then answers from a built-in, keyword-matched knowledge base (`src/lib/knowledge.ts`), so visitors are never left without a reply. Each visitor is limited to 25 questions per 10 minutes to protect the API bill.

### Beat the Strategist: interactive optimiser

![Strategy Lab](docs/strategy.png)

A 52-lap race with a 21.5 s pit loss and a rule that two different compounds must be used (`src/lib/strategy.ts`):

- **Lap-time model:** base pace + compound offset + linear degradation + a non-linear tyre "cliff" − fuel burn.
- **Optimiser:** brute-forces every legal 1-stop and 2-stop plan (about 20,000 candidates) to find the fastest race.
- **Feedback:** visitors build their own plan and see their gap to the optimal plan, a lap-time chart and a team-radio verdict.

A bonus reaction test reproduces the start-light sequence with a random hold time and jump-start detection.

### Details

- **Sound:** engine note, start-light beeps and radio clicks are all synthesized with the Web Audio API (no audio files). The header has an **Engine on/off** switch for the engine note alone, and a speaker button to mute everything; on mobile both are in the header and menu. Choices are remembered.
- **Section wipes:** navigation links sweep a red slanted slab across the screen, showing the section name, before jumping there.
- **Dashboard:** a small speed chip in the corner that expands on hover, and opens fully in the Data Lab and Strategy sections.
- **Easter eggs:** type `13`, `box` or `drs`, or enter the Konami code.
- **Accessibility:** respects `prefers-reduced-motion`. With it on, the preloader, opening film, wipes, cursor and particle effects are skipped. Game keys only work after you click the game, so they never hijack page scrolling.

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
| AI | Anthropic TypeScript SDK (streaming), with an offline fallback |
| Sound | Web Audio API (synthesized) |
| 3D | three.js (WebGL, custom shader, lazy-loaded) |
| Charts | Hand-built SVG and canvas (no chart library) |
| Hosting | Vercel |

---

## Project structure

```
src/
├── app/
│   ├── layout.tsx         # fonts, metadata
│   ├── page.tsx           # section composition
│   ├── actions.ts         # contact form server action (Resend)
│   ├── api/engineer/      # AI race engineer (streams NDJSON)
│   └── globals.css        # design tokens (70/30/10)
├── components/            # one component per section
│   ├── Hero.tsx  Driver.tsx (driver + spec sheet)  Chapters.tsx (manifesto, projects, certifications)
│   ├── DataLab.tsx  StrategyLab.tsx  ReactionTest.tsx
│   ├── GithubStats.tsx  Contact.tsx  Footer.tsx
│   ├── Helmet.tsx  Helmet3D.tsx  RaceLine.tsx  Dashboard.tsx
│   ├── DriveGame.tsx  EngineerChat.tsx  Extras.tsx  fx.tsx  Sculpture.tsx
│   └── Nav.tsx  ui.tsx
├── data/
│   └── profile.ts         # all content: projects, skills, awards, links
└── lib/
    ├── telemetry.ts       # track + lap physics simulation
    ├── strategy.ts        # tyre model + strategy optimiser
    ├── github.ts          # cached GitHub stats
    ├── sculpture.ts       # three.js telemetry sculpture
    ├── race3d.ts          # 3D world for the Hot Lap
    ├── f1car.ts           # procedural F1 car
    ├── engine-audio.ts    # synthesised F1 V6 engine
    ├── helmet3d.ts        # procedural 3D helmet
    ├── knowledge.ts       # race-engineer prompt + offline answers
    ├── sound.ts           # Web Audio synth
    └── hooks.ts           # intro / sound / toast stores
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
ANTHROPIC_API_KEY=    # enables live AI answers from the race engineer
ENGINEER_MODEL=       # optional: override the Claude model the engineer uses
```

Without `ANTHROPIC_API_KEY`, the race engineer says the key is missing and answers from its built-in knowledge base.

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
  image: "/images/pit-strategy.webp", // optional screenshot in public/images
}
```

Projects without an `image` get a generated poster (key metric over a telemetry trace). The portrait lives at `public/images/eahiya-portrait.webp`; the opening film's YouTube ID and clip length are constants at the top of `src/components/Hero.tsx`.

---

## Opening film

The hero plays `public/media/hero.mp4` (720p, about 9 MB) on screens 768 px and wider, and `public/media/hero-mobile.mp4` (480p, about 4.5 MB) on phones. `public/media/hero-poster.webp` shows until the film plays. If the film is missing or fails to load, the hero keeps the poster and everything else works. It's third-party footage (Formula 1), so replace it if the rights holder ever asks.

- **To swap it:** replace the three files with another clip prepared as below.
- **To host it elsewhere** (for example a Vercel Blob store): set `NEXT_PUBLIC_HERO_VIDEO` to its URL and redeploy (phones then get the same file).

The clips are two-pass H.264 with `+faststart`, so they start before they have fully downloaded. Fast, grainy race footage needs about 1.25 Mbps at 720p to stay clean; lower than that turns blocky.

```bash
# desktop, 720p
ffmpeg -i source.mp4 -vf scale=1280:-2 -c:v libx264 -preset slower -b:v 1250k -maxrate 2500k -bufsize 5000k -pass 1 -an -f mp4 /dev/null
ffmpeg -i source.mp4 -vf scale=1280:-2 -c:v libx264 -preset slower -b:v 1250k -maxrate 2500k -bufsize 5000k -pass 2 \
  -c:a aac -b:a 64k -movflags +faststart public/media/hero.mp4
# phones, 480p: same two passes with scale=854:-2, -b:v 600k -maxrate 1200k -bufsize 2400k, -b:a 48k → hero-mobile.mp4
# poster
ffmpeg -ss 2 -i source.mp4 -frames:v 1 -vf scale=1920:-2 -c:v libwebp -quality 72 public/media/hero-poster.webp
```

---

## Deployment

1. Import this repository at [vercel.com/new](https://vercel.com/new).
2. Add the environment variables above in **Project → Settings → Environment Variables**. Set `ANTHROPIC_API_KEY` there to turn on live AI answers.
3. Deploy. Every push to `main` redeploys automatically.

---

## About me

**Eahiya A**: B.E. Computer Science & Engineering (AI & ML), Sri Krishna College of Technology, Coimbatore.
Seeking **Data Analyst, Data Science and Machine Learning internships**.

[LinkedIn](https://www.linkedin.com/in/eahiya-azad) · [GitHub](https://github.com/Eahiya) · [Email](mailto:eahiyaazad@gmail.com)

---

<sub>Independent personal project. The design is inspired by Formula 1; it is not affiliated with, endorsed by or connected to Formula 1, the FIA or any team. All telemetry and strategy data on the site is simulated.</sub>
