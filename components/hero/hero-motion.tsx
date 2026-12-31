"use client";

import { useEffect, useRef } from "react";
import { MOTION_OK } from "@/lib/motion/media";
import {
  playAmbientLayers,
  playHeroIntro,
  splitHeadline,
} from "@/lib/motion/hero-intro";

/**
 * Wraps the hero. Content is fully visible by default (SSR / no-JS /
 * reduced-motion). When motion is allowed the headline is split into
 * characters and the intro plays in <= 1.2 s. The split and the animations
 * need no library (Web Animations API), so the intro costs almost no main-thread
 * time; under prefers-reduced-motion none of it runs. The split keeps the
 * headline a single phrase for screen readers (aria-label on the group).
 */
export function HeroMotion({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    if (!window.matchMedia(MOTION_OK).matches) {
      el.setAttribute("data-intro", "skipped");
      return;
    }
    const headline = el.querySelector<HTMLElement>("[data-hero-headline]");
    const background = el.querySelector<HTMLElement>("[data-hero-bg]");
    if (!headline || !background) {
      el.setAttribute("data-intro", "skipped");
      return;
    }
    const split = splitHeadline(headline);
    el.setAttribute("data-intro", "playing");
    const stopIntro = playHeroIntro(
      {
        background,
        chars: split.chars,
        fades: Array.from(el.querySelectorAll<HTMLElement>("[data-hero-fade]")),
      },
      () => el.setAttribute("data-intro", "done"),
    );
    const stopAmbient = playAmbientLayers(
      Array.from(el.querySelectorAll<HTMLElement>("[data-hero-layer]")),
    );
    return () => {
      stopIntro();
      stopAmbient();
      split.revert();
    };
  }, []);

  return (
    <div ref={root} data-intro="pending" className="contents">
      {children}
    </div>
  );
}
