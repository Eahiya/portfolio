import { profile } from "@/data/profile";
import { getGithubStats } from "@/lib/github";
import { Reveal, SectionHeader } from "./ui";

const shades = ["var(--carbon)", "var(--carbon-3)", "var(--ink-muted)", "var(--ink-faint)", "var(--paper-3)", "var(--paper-2)"];

function ago(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export async function GithubStats() {
  const s = await getGithubStats(profile.githubUser);

  return (
    <section id="github" className="border-y border-line bg-paper-2/50">
      <div className="mx-auto max-w-7xl px-4 py-24 md:px-8 md:py-28">
        <SectionHeader
          sector="S3"
          index="08"
          kicker="Live timing"
          title="Live from GitHub."
          intro="Pulled from the GitHub API and refreshed hourly."
        />

        {!s.ok ? (
          <div className="rounded-xl border border-line p-8 text-center">
            <p className="font-mono text-sm text-ink-muted">Timing feed unavailable right now.</p>
            <a href={profile.github} target="_blank" rel="noreferrer" className="mt-3 inline-block font-bold text-rosso underline-offset-4 hover:underline">
              View github.com/{profile.githubUser} ↗
            </a>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
            <Reveal>
              <div className="grid grid-cols-2 gap-3">
                {[
                  ["Public repos", s.publicRepos],
                  ["Followers", s.followers],
                  ["Stars earned", s.stars],
                  ["Forks", s.forks],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-xl border border-line bg-paper p-5">
                    <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted">{k}</div>
                    <div className="mt-1 text-4xl font-black tabular">{v}</div>
                  </div>
                ))}
              </div>
              {s.languages.length > 0 && (
                <div className="mt-3 rounded-xl border border-line bg-paper p-5">
                  <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted">Languages by repo</div>
                  <div className="mt-3 flex h-3 overflow-hidden rounded-sm">
                    {s.languages.map((l, i) => (
                      <div key={l.name} style={{ flex: l.count, background: i === 0 ? "var(--rosso)" : shades[i] }} title={l.name} />
                    ))}
                  </div>
                  <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                    {s.languages.map((l, i) => (
                      <li key={l.name} className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-sm" style={{ background: i === 0 ? "var(--rosso)" : shades[i] }} />
                        {l.name} <span className="font-mono text-ink-faint">{l.count}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Reveal>

            <Reveal delay={0.08}>
              <div className="overflow-hidden rounded-xl border border-line bg-paper">
                <div className="flex items-center justify-between bg-carbon px-5 py-3 text-paper">
                  <span className="font-mono text-xs uppercase tracking-[0.2em]">Latest pushes</span>
                  <a href={profile.github} target="_blank" rel="noreferrer" className="font-mono text-xs text-rosso hover:underline">
                    @{s.login} ↗
                  </a>
                </div>
                <ol>
                  {s.recent.map((r, i) => (
                    <li key={r.name} className="border-t border-line first:border-0">
                      <a href={r.url} target="_blank" rel="noreferrer" className="grid grid-cols-[2.5rem_1fr_auto] items-center gap-3 px-5 py-4 transition hover:bg-paper-2">
                        <span className="font-mono text-sm font-bold text-ink-muted">P{i + 1}</span>
                        <span className="min-w-0">
                          <span className="block truncate font-semibold">{r.name}</span>
                          <span className="block truncate text-sm text-ink-muted">{r.description ?? r.language ?? "—"}</span>
                        </span>
                        <span className="font-mono text-xs text-ink-faint">{ago(r.pushedAt)}</span>
                      </a>
                    </li>
                  ))}
                </ol>
              </div>
              {/* Contribution heatmap (third-party chart service, rendered in Rosso) */}
              <div className="mt-3 overflow-x-auto rounded-xl border border-line bg-paper p-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`https://ghchart.rshah.org/D40000/${profile.githubUser}`}
                  alt={`GitHub contribution chart for ${profile.githubUser}`}
                  className="min-w-[640px]"
                  loading="lazy"
                />
              </div>
            </Reveal>
          </div>
        )}
      </div>
    </section>
  );
}
