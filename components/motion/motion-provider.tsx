"use client";

import { MotionConfig } from "motion/react";
import { useEffect } from "react";

export function MotionProvider({ children }: { children: React.ReactNode }) {
  // Hydration marker: interactive controls only work after this runs, so e2e
  // tests (and monitoring) can wait for it instead of racing slow hydration.
  useEffect(() => {
    document.documentElement.setAttribute("data-hydrated", "true");
  }, []);
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
