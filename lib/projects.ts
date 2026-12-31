import type { Project } from "@/lib/content-schemas";

export type ProjectFilter = "all" | "ai" | "fullstack";

export const PROJECT_FILTERS: { id: ProjectFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "ai", label: "AI" },
  { id: "fullstack", label: "Full-Stack" },
];

export const CATEGORY_LABELS: Record<Project["category"], string> = {
  ai: "AI",
  fullstack: "Full-Stack",
  both: "AI + Full-Stack",
};

/** "ai" shows ai + both, "fullstack" shows fullstack + both, "all" restores everything. */
export function filterProjects(
  projects: readonly Project[],
  filter: ProjectFilter,
): Project[] {
  if (filter === "all") return [...projects];
  return projects.filter((p) => p.category === filter || p.category === "both");
}

export function sortProjects(projects: readonly Project[]): Project[] {
  return [...projects].sort((a, b) => a.order - b.order);
}

export type ProjectLink = {
  kind: "github" | "live";
  label: string;
  href: string;
};

export function projectLinks(project: Project): ProjectLink[] {
  const links: ProjectLink[] = [];
  if (project.githubUrl)
    links.push({ kind: "github", label: "GitHub", href: project.githubUrl });
  if (project.liveUrl)
    links.push({ kind: "live", label: "Live demo", href: project.liveUrl });
  return links;
}

/** Featured cards span two columns on large screens. */
export function cardSpan(project: Project): 1 | 2 {
  return project.featured ? 2 : 1;
}
