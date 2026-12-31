import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ProjectsGrid } from "@/components/projects/projects-grid";
import { projects } from "@/content/projects";
import { projectsSchema, type Project } from "@/lib/content-schemas";
import { filterProjects, projectLinks, sortProjects } from "@/lib/projects";

const mk = (
  id: string,
  category: Project["category"],
  extra = {},
): Project => ({
  id,
  title: id,
  summary: "s",
  category,
  tags: ["t"],
  featured: false,
  order: 1,
  githubUrl: `https://github.com/o/${id}`,
  ...extra,
});

const set = [mk("a", "ai"), mk("b", "fullstack"), mk("c", "both")];

describe("project filters (REQ-005)", () => {
  it("AI shows ai and both only", () => {
    expect(filterProjects(set, "ai").map((p) => p.id)).toEqual(["a", "c"]);
  });
  it("Full-Stack shows fullstack and both only", () => {
    expect(filterProjects(set, "fullstack").map((p) => p.id)).toEqual([
      "b",
      "c",
    ]);
  });
  it("All restores the full set", () => {
    expect(filterProjects(set, "all")).toHaveLength(3);
  });
  it("sorts by order without mutating", () => {
    const input = [mk("x", "ai", { order: 2 }), mk("y", "ai", { order: 1 })];
    expect(sortProjects(input).map((p) => p.id)).toEqual(["y", "x"]);
    expect(input[0].id).toBe("x");
  });
});

describe("project content and links (REQ-005)", () => {
  it("content has 6-9 projects", () => {
    expect(projectsSchema.safeParse(projects).success).toBe(true);
    expect(projects.length).toBeGreaterThanOrEqual(6);
    expect(projects.length).toBeLessThanOrEqual(9);
  });
  it("builds github and live links", () => {
    const links = projectLinks(mk("a", "ai", { liveUrl: "https://x.dev" }));
    expect(links.map((l) => l.kind)).toEqual(["github", "live"]);
  });
});

describe("ProjectsGrid markup", () => {
  const html = renderToStaticMarkup(<ProjectsGrid projects={set} />);

  it("renders every card with category badge and tags", () => {
    expect(html.match(/data-testid="project-card"/g)).toHaveLength(3);
    expect(html).toContain("AI + Full-Stack");
  });
  it("every external link opens in a new tab with rel=noopener", () => {
    const anchors = html.match(/<a [^>]*>/g) ?? [];
    expect(anchors).toHaveLength(3);
    for (const a of anchors) {
      expect(a).toContain('target="_blank"');
      expect(a).toMatch(/rel="[^"]*noopener/);
    }
  });
  it("has All/AI/Full-Stack chips with All pressed, links not tabindex-removed", () => {
    expect(html).toMatch(/aria-pressed="true"[^>]*>All</);
    expect(html).toContain(">AI<");
    expect(html).toContain(">Full-Stack<");
    expect(html).not.toContain('tabindex="-1"');
  });
});
