"use client";

import { useEffect, useRef } from "react";
import { MOTION_OK } from "@/lib/motion/gsap";

/** Fraction of the element that must be visible before the animation plays. */
export const IN_VIEW_THRESHOLD = 0.3;

/**
 * Plays a CSS transform/opacity animation exactly once when 30% of the element
 * is visible. Markup renders in its final state (no JS / reduced motion =
 * nothing animates). With motion allowed the element is "armed"
 * (data-motion="armed", initial state) and flipped to "done" once.
 */
export function InViewOnce({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !window.matchMedia(MOTION_OK).matches) return;
    el.dataset.motion = "armed";
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          el.dataset.motion = "done";
          io.disconnect();
        }
      },
      { threshold: IN_VIEW_THRESHOLD },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
