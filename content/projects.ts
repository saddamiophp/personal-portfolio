import type { Project } from "@/lib/content-schemas";

// Source: public GitHub repos (see projects.seed.json, refresh with `pnpm content:fetch`).
// The owner must choose 6-9 cards (SRD 8.3 Q6); the first three are the only
// non-fork public repos with no description yet, so summaries need the owner.
export const projects: Project[] = [
  {
    id: "personal-portfolio",
    title: "Personal portfolio",
    summary:
      "This site: Next.js, React, TypeScript and Tailwind, deployed on Vercel.",
    category: "fullstack",
    tags: ["Next.js", "TypeScript", "Tailwind CSS"],
    githubUrl: "https://github.com/saddamiophp/personal-portfolio",
    featured: true,
    order: 1,
  },
  {
    id: "todo-app",
    title: "todoApp",
    summary: "[[TODO-OWNER]]",
    category: "fullstack",
    tags: ["TypeScript"],
    githubUrl: "https://github.com/saddamiophp/todoApp",
    featured: false,
    order: 2,
  },
  {
    id: "note-package",
    title: "note-package",
    summary: "Sample Node package.",
    category: "fullstack",
    tags: ["TypeScript", "Node.js"],
    githubUrl: "https://github.com/saddamiophp/note-package",
    featured: false,
    order: 3,
  },
  ...[4, 5, 6].map((n): Project => ({
    id: `project-${n}`,
    title: "[[TODO-OWNER]]",
    summary: "[[TODO-OWNER]]",
    category: "both",
    tags: [],
    featured: false,
    order: n,
  })),
];
