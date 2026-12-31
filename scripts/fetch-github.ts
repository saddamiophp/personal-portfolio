import { writeFileSync } from "node:fs";
import { projectsSeedSchema } from "../lib/content-schemas";

// Pulls public repo metadata into content/projects.seed.json. The seed is a
// starting point for the owner/maintainer; curated cards live in
// content/projects.ts. Usage: pnpm content:fetch [github-user]
// Set GITHUB_TOKEN to avoid the unauthenticated rate limit (optional).
const user = process.argv[2] ?? process.env.GITHUB_USER ?? "saddamiophp";
const headers: Record<string, string> = {
  Accept: "application/vnd.github+json",
  "User-Agent": "portfolio-content-fetch",
};
if (process.env.GITHUB_TOKEN)
  headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

type Repo = {
  name: string;
  description: string | null;
  language: string | null;
  topics?: string[];
  stargazers_count: number;
  html_url: string;
  homepage: string | null;
  pushed_at: string;
  fork: boolean;
  archived: boolean;
};

async function main() {
  const res = await fetch(
    `https://api.github.com/users/${encodeURIComponent(user)}/repos?per_page=100&sort=pushed&type=owner`,
    { headers },
  );
  if (!res.ok) throw new Error(`GitHub API ${res.status} for user "${user}"`);
  const repos = (await res.json()) as Repo[];
  const seed = projectsSeedSchema.parse({
    source:
      "GitHub REST API (public repositories, forks and archived excluded)",
    user,
    fetchedAt: new Date().toISOString(),
    repos: repos
      .filter((r) => !r.fork && !r.archived)
      .map((r) => ({
        name: r.name,
        description: r.description,
        language: r.language,
        topics: r.topics ?? [],
        stars: r.stargazers_count,
        url: r.html_url,
        homepage: r.homepage || null,
        pushedAt: r.pushed_at,
      })),
  });
  writeFileSync(
    "content/projects.seed.json",
    JSON.stringify(seed, null, 2) + "\n",
  );
  console.log(
    `Wrote ${seed.repos.length} repos for ${user} to content/projects.seed.json`,
  );
}

main().catch((e) => {
  console.error(String(e));
  process.exit(1);
});
