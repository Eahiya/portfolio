# Eahiya A — Portfolio (#13)

A Formula 1-inspired personal portfolio built with Next.js 16, Tailwind CSS 4 and Motion.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Edit content

All content lives in **`src/data/profile.ts`**: projects, skills, certifications, awards and contact details.

To add project links, set `live` and/or `repo` on a project:

```ts
{ slug: "pit-strategy", ..., live: "https://...", repo: "https://github.com/Eahiya/..." }
```

## Colour system (70 / 30 / 10)

Defined as CSS tokens in `src/app/globals.css`:

| Share | Token | Use |
|---|---|---|
| 70% | `--paper` | page canvas and large surfaces |
| 30% | `--carbon` | text, dark panels, structure |
| 10% | `--rosso` (#D40000) | CTAs, highlights and live signals only |

**Dark mode later:** redefine the same tokens under `:root[data-theme="dark"]`. No component changes are needed.

## Environment variables (optional)

| Variable | Purpose |
|---|---|
| `RESEND_API_KEY` | Enables the contact form. Without it, the form asks people to email directly. |
| `CONTACT_TO_EMAIL` | Inbox that receives messages. Defaults to the email in `profile.ts`. |
| `CONTACT_FROM_EMAIL` | Sender address (needs a domain verified in Resend). Defaults to `onboarding@resend.dev`. |
| `GITHUB_TOKEN` | Raises the GitHub API rate limit for the live stats. Needs no scopes. |

## Deploy

Push to GitHub, import the repo on Vercel, add the environment variables above, then deploy.
