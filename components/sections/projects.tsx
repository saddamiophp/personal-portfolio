import { ProjectsGrid } from "@/components/projects/projects-grid";
import { Section } from "@/components/ui/section";
import { getContent } from "@/lib/content";

export function Projects() {
  const { projects } = getContent();
  return (
    <Section id="projects" eyebrow="Projects" title="Selected projects">
      <ProjectsGrid projects={projects} />
    </Section>
  );
}
