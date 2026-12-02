import { cacheLife } from "next/cache";

export type GithubStats = {
  ok: true;
  login: string;
  avatar: string;
  publicRepos: number;
  followers: number;
  stars: number;
  forks: number;
  languages: { name: string; count: number }[];
  recent: { name: string; url: string; description: string | null; language: string | null; pushedAt: string; stars: number }[];
};

type Repo = {
  name: string;
  html_url: string;
  description: string | null;
  language: string | null;
  pushed_at: string;
  stargazers_count: number;
  forks_count: number;
  fork: boolean;
};

// Cached for an hour: GitHub's unauthenticated limit is 60 req/hour/IP.
// Set GITHUB_TOKEN in the environment to raise it (no scopes needed).
export async function getGithubStats(user: string): Promise<GithubStats | { ok: false }> {
  "use cache";
  cacheLife("hours");

  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "portfolio-site",
  };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

  try {
    const [uRes, rRes] = await Promise.all([
      fetch(`https://api.github.com/users/${user}`, { headers }),
      fetch(`https://api.github.com/users/${user}/repos?per_page=100&sort=pushed`, { headers }),
    ]);
    if (!uRes.ok || !rRes.ok) return { ok: false };
    const u = await uRes.json();
    const repos: Repo[] = (await rRes.json()).filter((r: Repo) => !r.fork);

    const langMap = new Map<string, number>();
    repos.forEach((r) => r.language && langMap.set(r.language, (langMap.get(r.language) ?? 0) + 1));

    return {
      ok: true,
      login: u.login,
      avatar: u.avatar_url,
      publicRepos: u.public_repos,
      followers: u.followers,
      stars: repos.reduce((a, r) => a + r.stargazers_count, 0),
      forks: repos.reduce((a, r) => a + r.forks_count, 0),
      languages: [...langMap.entries()]
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 6),
      recent: repos.slice(0, 4).map((r) => ({
        name: r.name,
        url: r.html_url,
        description: r.description,
        language: r.language,
        pushedAt: r.pushed_at,
        stars: r.stargazers_count,
      })),
    };
  } catch {
    return { ok: false };
  }
}
