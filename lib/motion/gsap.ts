"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

let registered = false;

/** Register GSAP plugins once, client side only. */
export function registerGsap() {
  if (!registered && typeof window !== "undefined") {
    gsap.registerPlugin(ScrollTrigger);
    registered = true;
  }
  return { gsap, ScrollTrigger };
}

export const MOTION_OK = "(prefers-reduced-motion: no-preference)";
export const FINE_POINTER = "(hover: hover) and (pointer: fine)";

/**
 * Run `setup` only when motion is allowed (gsap.matchMedia). Content is
 * visible by default: `html.js-motion` (which hides [data-reveal] elements
 * ahead of their animation) is added here and removed on revert/reduce.
 * Returns a cleanup function.
 */
export function withMotion(setup: (g: typeof gsap) => void | (() => void)) {
  const { gsap: g } = registerGsap();
  const mm = g.matchMedia();
  mm.add(MOTION_OK, () => {
    document.documentElement.classList.add("js-motion");
    const cleanup = setup(g);
    return () => {
      document.documentElement.classList.remove("js-motion");
      cleanup?.();
    };
  });
  return () => mm.revert();
}
