"use client";

import { motion, useMotionValue, useSpring, useTransform } from "motion/react";
import { useRef, useState } from "react";
import type { Project } from "@/lib/content-schemas";
import { trackEvent } from "@/lib/analytics";
import { CATEGORY_LABELS, cardSpan, projectLinks } from "@/lib/projects";
import { useReducedMotion } from "@/lib/motion/hooks";

const MAX_TILT = 6;

function isMouseLike(pointerType: string) {
  return pointerType === "mouse" || pointerType === "pen";
}

export function ProjectCard({ project }: { project: Project }) {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const [active, setActive] = useState(false);
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const rotateY = useSpring(useTransform(px, [0, 1], [-MAX_TILT, MAX_TILT]), {
    stiffness: 200,
    damping: 20,
  });
  const rotateX = useSpring(useTransform(py, [0, 1], [MAX_TILT, -MAX_TILT]), {
    stiffness: 200,
    damping: 20,
  });
  const spotlight = useTransform(
    [px, py],
    ([x, y]: number[]) =>
      `radial-gradient(320px circle at ${x * 100}% ${y * 100}%, color-mix(in srgb, var(--color-violet) 28%, transparent), transparent 70%)`,
  );
  const clearTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  function moveTo(clientX: number, clientY: number) {
    const r = ref.current?.getBoundingClientRect();
    if (!r || !r.width || !r.height) return;
    px.set((clientX - r.left) / r.width);
    py.set((clientY - r.top) / r.height);
  }
  function reset() {
    px.set(0.5);
    py.set(0.5);
  }

  const links = projectLinks(project);

  return (
    <motion.article
      ref={ref}
      layout
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.3 }}
      data-testid="project-card"
      data-category={project.category}
      data-active={active || undefined}
      style={
        !reduced && active
          ? { rotateX, rotateY, transformPerspective: 900 }
          : undefined
      }
      onPointerEnter={(e) => {
        if (isMouseLike(e.pointerType)) setActive(true);
      }}
      onPointerMove={(e) => {
        if (isMouseLike(e.pointerType)) moveTo(e.clientX, e.clientY);
      }}
      onPointerLeave={(e) => {
        if (isMouseLike(e.pointerType)) {
          setActive(false);
          reset();
        }
      }}
      // Tap equivalent on touch: the effect shows under the finger briefly.
      onPointerDown={(e) => {
        if (e.pointerType !== "touch") return;
        clearTimeout(clearTimer.current);
        moveTo(e.clientX, e.clientY);
        setActive(true);
        clearTimer.current = setTimeout(() => {
          setActive(false);
          reset();
        }, 900);
      }}
      // Keyboard equivalent: spotlight + glow while focus is inside the card.
      onFocus={() => {
        reset();
        setActive(true);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          setActive(false);
          reset();
        }
      }}
      className={`glass bg-surface-2/60 group relative flex flex-col overflow-hidden rounded-lg p-6 transition-shadow duration-200 data-[active]:shadow-[0_8px_40px_-12px_var(--color-violet)] ${
        cardSpan(project) === 2 ? "lg:col-span-2" : ""
      }`}
    >
      <motion.div
        aria-hidden
        data-testid="project-spotlight"
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-200 group-data-[active]:opacity-100"
        style={{ background: spotlight }}
      />
      <div className="relative flex flex-1 flex-col">
        <span className="text-violet-text border-violet/40 mb-4 w-fit rounded-full border px-3 py-1 font-mono text-xs tracking-wide uppercase">
          {CATEGORY_LABELS[project.category]}
        </span>
        <h3 className="font-display text-ink text-2xl font-semibold">
          {project.title}
        </h3>
        <p className="text-muted mt-2 flex-1">{project.summary}</p>
        {project.tags.length > 0 && (
          <ul className="mt-4 flex flex-wrap gap-2" aria-label="Technologies">
            {project.tags.map((t) => (
              <li
                key={t}
                className="bg-surface text-muted rounded-md px-2 py-1 font-mono text-xs"
              >
                {t}
              </li>
            ))}
          </ul>
        )}
        {links.length > 0 && (
          <ul className="mt-5 flex flex-wrap gap-3">
            {links.map((l) => (
              <li key={l.kind}>
                <a
                  href={l.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-link-kind={l.kind}
                  onClick={() =>
                    trackEvent("project_outbound", {
                      project: project.id,
                      kind: l.kind,
                    })
                  }
                  className="text-ink hover:text-cyan decoration-violet inline-flex min-h-11 items-center gap-1 font-medium underline underline-offset-4"
                >
                  {l.label}
                  <span className="sr-only">
                    {" "}
                    for {project.title} (opens in a new tab)
                  </span>
                  <span aria-hidden>↗</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </motion.article>
  );
}
