import { InViewOnce } from "@/components/motion/in-view-once";
import { BentoGrid, BentoTile } from "@/components/ui/bento";
import { Section } from "@/components/ui/section";
import { getContent } from "@/lib/content";
import type { SkillCategory } from "@/lib/content-schemas";

const MAX_LEVEL = 5;

// Literal class names so Tailwind can see them. AI/Full-stack are half width on
// large screens, Cloud spans the full row; on small screens Cloud spans both columns.
const LAYOUT: Record<SkillCategory["id"], { span: 2 | 4; cls: string }> = {
  ai: { span: 2, cls: "" },
  fullstack: { span: 2, cls: "" },
  cloud: { span: 4, cls: "sm:col-span-2" },
};

/** Decorative orbit graphic; hidden from assistive tech (the text list carries the content). */
function Orbit({ count }: { count: number }) {
  const n = Math.min(count, 6);
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="-50 -50 100 100"
      className="pointer-events-none absolute -top-6 -right-6 h-32 w-32 opacity-60"
    >
      <circle r="18" className="skill-ring" />
      <circle r="32" className="skill-ring" />
      <circle r="46" className="skill-ring" />
      {Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2;
        const r = 18 + (i % 3) * 14;
        return (
          <circle
            key={i}
            cx={(Math.cos(a) * r).toFixed(2)}
            cy={(Math.sin(a) * r).toFixed(2)}
            r="2.5"
            className="skill-node"
            style={{ "--i": i } as React.CSSProperties}
          />
        );
      })}
    </svg>
  );
}

export function SkillsGrid({ categories }: { categories: SkillCategory[] }) {
  return (
    <BentoGrid>
      {categories.map((cat) => {
        const { span, cls } = LAYOUT[cat.id];
        return (
          <BentoTile
            key={cat.id}
            span={span}
            className={`${cls} relative overflow-hidden`}
          >
            <InViewOnce className="skill-tile">
              <Orbit count={cat.skills.length} />
              <h3 className="font-display text-xl font-semibold">
                {cat.title}
              </h3>
              <p className="text-muted mt-1 max-w-prose text-sm">
                {cat.description}
              </p>
              <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                {cat.skills.map((s, i) => (
                  <li key={`${s.name}-${i}`}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="font-medium">{s.name}</span>
                      <span className="text-muted font-mono text-xs">
                        <span className="sr-only">Level </span>
                        {s.level}
                        <span aria-hidden="true">/{MAX_LEVEL}</span>
                        <span className="sr-only"> of {MAX_LEVEL}</span>
                      </span>
                    </div>
                    <div
                      aria-hidden="true"
                      className="skill-track mt-2 h-1.5 overflow-hidden rounded-full"
                    >
                      <div
                        className="skill-bar h-full origin-left rounded-full"
                        style={
                          {
                            "--level": s.level / MAX_LEVEL,
                            "--i": i,
                          } as React.CSSProperties
                        }
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </InViewOnce>
          </BentoTile>
        );
      })}
    </BentoGrid>
  );
}

export function Skills() {
  return (
    <Section
      id="skills"
      eyebrow="Skills"
      title="Skills across AI and full-stack"
    >
      <SkillsGrid categories={getContent().skills} />
    </Section>
  );
}
