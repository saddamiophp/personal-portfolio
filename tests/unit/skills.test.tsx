import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { IN_VIEW_THRESHOLD } from "@/components/motion/in-view-once";
import { SkillsGrid } from "@/components/sections/skills";
import { skills } from "@/content/skills";
import { skillsSchema } from "@/lib/content-schemas";

const html = renderToStaticMarkup(<SkillsGrid categories={skills} />);
// Approximate the accessibility tree: drop svg and aria-hidden spans/divs, then tags.
const text = html
  .replace(/<svg[\s\S]*?<\/svg>/g, "")
  .replace(/<span aria-hidden="true">[\s\S]*?<\/span>/g, "")
  .replace(/<div aria-hidden="true"[\s\S]*?<\/div><\/div>/g, "")
  .replace(/<[^>]+>/g, " ")
  .replace(/\s+/g, " ");

describe("skills bento grid (REQ-004)", () => {
  it("content has at least AI, Full-Stack and Cloud categories", () => {
    const ids = skillsSchema.parse(skills).map((c) => c.id);
    expect(ids).toEqual(expect.arrayContaining(["ai", "fullstack", "cloud"]));
  });

  it("renders every category title from content", () => {
    for (const c of skills)
      expect(html).toContain(c.title.replace(/&/g, "&amp;"));
  });

  it("exposes every skill name and level as text", () => {
    for (const c of skills)
      for (const s of c.skills) {
        expect(text).toContain(s.name);
        expect(text).toContain(`Level ${s.level} of 5`);
      }
  });

  it("hides decorative visuals from assistive technology", () => {
    expect(html).toMatch(/<svg[^>]*aria-hidden="true"/);
    expect(html).toMatch(/aria-hidden="true"[^>]*class="skill-track/);
  });

  it("uses one column on mobile and at most two below 768px", () => {
    expect(html).toContain("grid-cols-1");
    expect(html).toContain("sm:grid-cols-2");
    // no multi-column utility without an md:/lg: prefix
    expect(html).not.toMatch(/(^|[ "])grid-cols-[3-9]/);
    expect(html).not.toMatch(/(^|[ "])sm:grid-cols-[3-9]/);
  });

  it("triggers at 30% visibility", () => {
    expect(IN_VIEW_THRESHOLD).toBe(0.3);
  });
});

describe("skills motion CSS", () => {
  const css = readFileSync("app/globals.css", "utf8");
  const block = css.slice(css.indexOf("Skills tiles"));

  it("transitions only transform and opacity, never loops", () => {
    const decls = [...block.matchAll(/transition:([\s\S]*?);/g)];
    expect(decls.length).toBeGreaterThan(0);
    for (const m of decls)
      for (const part of m[1].split(/,(?![^(]*\))/)) {
        expect(["transform", "opacity"]).toContain(part.trim().split(/\s+/)[0]);
      }
    expect(block).not.toMatch(/animation:|infinite/);
  });

  it("hides tiles only when armed by JS (visible by default)", () => {
    const hidden = [
      ...block.matchAll(/([^{}]+)\{[^}]*(?:scaleX\(0\)|opacity: 0)/g),
    ];
    expect(hidden.length).toBeGreaterThan(0);
    for (const m of hidden) expect(m[1]).toContain('data-motion="armed"');
  });
});
