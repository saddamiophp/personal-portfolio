import type { ZodType } from "zod";
import { demo } from "@/content/demo";
import { experience } from "@/content/experience";
import { profile } from "@/content/profile";
import { projects } from "@/content/projects";
import seed from "@/content/projects.seed.json";
import { skills } from "@/content/skills";
import { social } from "@/content/social";
import { testimonials } from "@/content/testimonials";
import { findTodoMarkers } from "./content-check";
import {
  demoSchema,
  experienceSchema,
  profileSchema,
  projectsSchema,
  projectsSeedSchema,
  skillsSchema,
  socialSchema,
  testimonialsSchema,
} from "./content-schemas";

function parse<T>(file: string, schema: ZodType<T>, data: unknown): T {
  const r = schema.safeParse(data);
  if (r.success) return r.data;
  const lines = r.error.issues.map(
    (i) => `  ${file}: field "${i.path.join(".") || "(root)"}": ${i.message}`,
  );
  throw new Error(`Invalid content:\n${lines.join("\n")}`);
}

/** Validate all content. Throws naming the file and field; in production also rejects placeholders. */
export function loadContent(
  env: Record<string, string | undefined> = process.env,
) {
  const content = {
    profile: parse("content/profile.ts", profileSchema, profile),
    experience: parse("content/experience.ts", experienceSchema, experience),
    skills: parse("content/skills.ts", skillsSchema, skills),
    projects: parse("content/projects.ts", projectsSchema, projects),
    testimonials: parse(
      "content/testimonials.ts",
      testimonialsSchema,
      testimonials,
    ),
    social: parse("content/social.ts", socialSchema, social),
    demo: parse("content/demo.ts", demoSchema, demo),
    projectsSeed: parse("content/projects.seed.json", projectsSeedSchema, seed),
  };
  if (env.VERCEL_ENV === "production") {
    const files = Object.fromEntries(
      Object.entries(content)
        .filter(([k]) => k !== "projectsSeed")
        .map(([k, v]) => [`content/${k}`, JSON.stringify(v, null, 1)]),
    );
    const hits = findTodoMarkers(files);
    if (hits.length) {
      const names = [...new Set(hits.map((h) => h.file))].join(", ");
      throw new Error(
        `Production build blocked: [[TODO-OWNER]] placeholders remain in ${names}`,
      );
    }
  }
  return content;
}

let cached: ReturnType<typeof loadContent> | undefined;
export function getContent() {
  return (cached ??= loadContent());
}
