import { z } from "zod";
import { TODO_MARKER } from "./content-check";

/**
 * Zod schemas for build-time content (SRD 5.4). A field that cannot be sourced
 * may hold the TODO marker instead of a real value; the marker is rejected in
 * production builds by lib/content.ts and scripts/check-content.ts.
 */
const todo = z.literal(TODO_MARKER);
/** Value of `schema`, or the TODO placeholder. */
const orTodo = <T extends z.ZodType>(schema: T) => z.union([todo, schema]);

const text = z.string().min(1);
const url = orTodo(z.url({ protocol: /^https?$/ }));
const monthStr = orTodo(z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/));
/** Local asset under /public, e.g. "/photo.jpg". */
const assetPath = orTodo(z.string().regex(/^\/[\w./-]+$/));

export const profileSchema = z.object({
  name: text,
  headline: text,
  valueProp: text,
  bio: text.refine(
    (s) => s.split(/\s+/).length <= 120,
    "bio must be <= 120 words",
  ),
  photo: assetPath.optional(),
  location: text.optional(),
  stats: z.array(z.object({ label: text, value: text })),
  /** Empty string (or omitted) = no résumé; the download button is hidden. */
  resumeUrl: z.union([z.literal(""), assetPath]).optional(),
  email: orTodo(z.email()),
  monogram: orTodo(text.max(3)),
});

export const experienceSchema = z.array(
  z.object({
    id: text,
    role: text,
    company: text,
    companyUrl: url.optional(),
    start: monthStr,
    end: monthStr.optional(),
    location: text.optional(),
    highlights: z.array(text).min(1).max(3),
    tags: z.array(text),
  }),
);

const skill = z.object({
  name: text,
  level: z.number().int().min(1).max(5),
  icon: text.optional(),
  years: z.number().nonnegative().optional(),
});

export const skillsSchema = z.array(
  z.object({
    id: z.enum(["ai", "fullstack", "cloud"]),
    title: text,
    description: text,
    skills: z.array(skill).min(1),
  }),
);

export const projectSchema = z.object({
  id: text,
  title: text,
  summary: text.max(200),
  category: z.enum(["ai", "fullstack", "both"]),
  tags: z.array(text),
  githubUrl: url.optional(),
  liveUrl: url.optional(),
  image: assetPath.optional(),
  featured: z.boolean(),
  order: z.number().int(),
});
export const projectsSchema = z.array(projectSchema).min(6).max(9);

export const testimonialsSchema = z.array(
  z.object({
    id: text,
    quote: text,
    author: text,
    title: text,
    company: text,
    avatar: assetPath.optional(),
    sourceUrl: url.optional(),
    approved: z.boolean(),
  }),
);

export const socialSchema = z.array(
  z.object({
    kind: z.enum(["email", "linkedin", "github"]),
    url: orTodo(z.string().regex(/^(https?:\/\/|mailto:)\S+$/)),
    label: text,
  }),
);

export const demoSchema = z.object({
  suggestedPrompts: z.array(text).min(1),
  replayFiles: z.array(z.string().regex(/^[\w./-]+\.json$/)),
  limits: z.object({
    perIp10m: z.number().int().positive(),
    perIpDay: z.number().int().positive(),
    globalDay: z.number().int().positive(),
    monthlyUsd: z.number().positive(),
    maxInputChars: z.number().int().positive(),
    maxOutputTokens: z.number().int().positive(),
    timeoutMs: z.number().int().positive(),
    /** Max simultaneous live runs across all visitors (SEC-001). */
    maxConcurrent: z.number().int().positive(),
  }),
  /** USD per million tokens, used to turn token usage into the spend counter. */
  pricing: z.object({
    inputUsdPerMTok: z.number().nonnegative(),
    outputUsdPerMTok: z.number().nonnegative(),
  }),
  model: text,
});

/** Shape of content/projects.seed.json written by scripts/fetch-github.ts. */
export const projectsSeedSchema = z.object({
  source: text,
  user: text,
  fetchedAt: z.string(),
  repos: z.array(
    z.object({
      name: text,
      description: z.string().nullable(),
      language: z.string().nullable(),
      topics: z.array(z.string()),
      stars: z.number().int(),
      url: z.url(),
      homepage: z.string().nullable(),
      pushedAt: z.string(),
    }),
  ),
});

export type Profile = z.infer<typeof profileSchema>;
export type Experience = z.infer<typeof experienceSchema>;
export type SkillCategory = z.infer<typeof skillsSchema>[number];
export type Project = z.infer<typeof projectSchema>;
export type Testimonial = z.infer<typeof testimonialsSchema>[number];
export type SocialLink = z.infer<typeof socialSchema>[number];
export type DemoConfig = z.infer<typeof demoSchema>;
