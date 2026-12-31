import type { SkillCategory } from "@/lib/content-schemas";

// Levels are the owner's self-assessment (1-5); the names/levels below are placeholders.
export const skills: SkillCategory[] = [
  {
    id: "ai",
    title: "AI Engineering",
    description:
      "Agentic AI, multi-agent systems, workflow automation, LLM application architecture.",
    skills: [{ name: "[[TODO-OWNER]]", level: 3 }],
  },
  {
    id: "fullstack",
    title: "Full-Stack",
    description: "Frontend, backend and shipped products.",
    // TypeScript is the dominant language of the owner's public GitHub repos.
    skills: [
      { name: "TypeScript", level: 3 },
      { name: "[[TODO-OWNER]]", level: 3 },
    ],
  },
  {
    id: "cloud",
    title: "Cloud, DevOps & Architecture",
    description: "Cloud, CI/CD and software architecture.",
    skills: [{ name: "[[TODO-OWNER]]", level: 3 }],
  },
];
