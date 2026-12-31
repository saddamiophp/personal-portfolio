"use client";

import { useEffect, useRef } from "react";
import { MOTION_OK } from "@/lib/motion";
import { buildHeroIntro } from "@/lib/motion/hero-intro";

/**
 * Wraps the hero. Content is fully visible by default (SSR / no-JS /
 * reduced-motion). When motion is allowed, GSAP and SplitText are loaded
 * lazily (SplitText is never fetched under prefers-reduced-motion), the
 * headline is split into characters and the intro plays in <= 1.2 s.
 * Only transform/opacity are animated. SplitText's aria handling keeps the
 * headline a single phrase for screen readers.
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
    let cancelled = false;
    let revert: (() => void) | undefined;

    (async () => {
      const [{ default: gsap }, { SplitText }] = await Promise.all([
        import("gsap"),
        import("gsap/SplitText"),
      ]);
      if (cancelled) return;
      gsap.registerPlugin(SplitText);
      const headline = el.querySelector<HTMLElement>("[data-hero-headline]");
      const background = el.querySelector<HTMLElement>("[data-hero-bg]");
      if (!headline || !background) return;

      const ctx = gsap.context(() => {
        const split = SplitText.create(headline, {
          type: "chars",
          aria: "auto",
        });
        el.setAttribute("data-intro", "playing");
        buildHeroIntro(
          gsap,
          {
            background,
            chars: split.chars,
            fades: Array.from(el.querySelectorAll("[data-hero-fade]")),
          },
          () => el.setAttribute("data-intro", "done"),
        );
        // Ambient layered background: transform-only loops.
        el.querySelectorAll<HTMLElement>("[data-hero-layer]").forEach(
          (layer, i) => {
            gsap.to(layer, {
              xPercent: i % 2 ? -12 : 12,
              yPercent: i % 2 ? 10 : -10,
              scale: 1.12,
              duration: 9 + i * 3,
              ease: "sine.inOut",
              repeat: -1,
              yoyo: true,
            });
          },
        );
        return () => split.revert();
      }, el);
      revert = () => ctx.revert();
    })();

    return () => {
      cancelled = true;
      revert?.();
    };
  }, []);

  return (
    <div ref={root} data-intro="pending" className="contents">
      {children}
    </div>
  );
}
