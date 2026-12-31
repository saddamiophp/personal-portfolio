"use client";

import { AnimatePresence, LayoutGroup } from "motion/react";
import { useState } from "react";
import type { Project } from "@/lib/content-schemas";
import {
  PROJECT_FILTERS,
  filterProjects,
  sortProjects,
  type ProjectFilter,
} from "@/lib/projects";
import { ProjectCard } from "./project-card";

export function ProjectsGrid({ projects }: { projects: Project[] }) {
  const [filter, setFilter] = useState<ProjectFilter>("all");
  const visible = filterProjects(sortProjects(projects), filter);

  return (
    <LayoutGroup>
      <div
        role="group"
        aria-label="Filter projects by category"
        className="mb-8 flex flex-wrap gap-3"
      >
        {PROJECT_FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={`min-h-11 rounded-full px-5 py-2 font-medium transition-colors ${
              filter === f.id
                ? "bg-[image:var(--gradient-accent)] text-base"
                : "glass text-ink hover:bg-surface-2"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>
      <p className="sr-only" role="status">
        Showing {visible.length} of {projects.length} projects
      </p>
      <div
        data-testid="project-grid"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
      >
        <AnimatePresence mode="popLayout">
          {visible.map((p) => (
            <ProjectCard key={p.id} project={p} />
          ))}
        </AnimatePresence>
      </div>
    </LayoutGroup>
  );
}
