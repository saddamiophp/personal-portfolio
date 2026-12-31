import { TODO_MARKER } from "../content-check";
import type { loadContent } from "../content";

type Content = ReturnType<typeof loadContent>;

const real = (s: string | undefined) => s !== undefined && s !== TODO_MARKER;

/** Specialist knowledge bases: the site's own content, minus placeholders and contact details. */
export function buildContexts(
  c: Pick<Content, "projects" | "skills" | "experience" | "profile">,
) {
  const projects = c.projects
    .filter((p) => real(p.title) && real(p.summary))
    .map((p) => ({
      id: p.id,
      title: p.title,
      summary: p.summary,
      category: p.category,
      tags: p.tags,
      githubUrl: real(p.githubUrl) ? p.githubUrl : undefined,
      liveUrl: real(p.liveUrl) ? p.liveUrl : undefined,
    }));
  const skills = {
    headline: c.profile.headline,
    bio: c.profile.bio,
    skills: c.skills.map((s) => ({
      category: s.title,
      skills: s.skills.map((k) => ({ name: k.name, level: k.level })),
    })),
    experience: c.experience.map((e) => ({
      role: e.role,
      company: e.company,
      start: e.start,
      end: e.end ?? "present",
      highlights: e.highlights.filter(real),
    })),
  };
  return {
    projects: JSON.stringify(projects),
    skills: JSON.stringify(skills),
    projectIds: projects.map((p) => p.id),
  };
}
