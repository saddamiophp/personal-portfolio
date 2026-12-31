"use client";

import { useEffect } from "react";
import { fx } from "@/lib/flags";
import { WIDE } from "@/lib/motion/media";
import { startReveals } from "@/lib/motion/reveals";

const HEAVY_SCROLL_FX = fx.smoothScroll || fx.pin || fx.parallax || fx.timeline;

/**
 * Mounts the scroll storytelling layer (REQ-012). Renders nothing.
 *
 * - Reveals (IntersectionObserver + CSS) start immediately and work at any
 *   width without a library.
 * - The GSAP layer (Lenis, ScrollTrigger pin/parallax/timeline) is loaded only
 *   at >= 768 px, after the hero intro has finished and the main thread is
 *   idle, so it never competes with LCP, hydration or the intro (REQ-002,
 *   REQ-020).
 */
export function ScrollEffects() {
  useEffect(() => {
    const disposers: Array<() => void> = [];
    if (fx.reveals) disposers.push(startReveals());

    if (HEAVY_SCROLL_FX) {
      const wide = window.matchMedia(WIDE);
      let started = false;
      let cancelled = false;
      let dispose: (() => void) | undefined;
      let idle: number | undefined;
      let mo: MutationObserver | undefined;
      let fallback: number | undefined;

      const load = () => {
        if (started || cancelled || !wide.matches) return;
        started = true;
        void import("@/lib/motion/scroll-effects")
          .then((m) => m.startScrollEffects())
          .then((d) => {
            if (cancelled) d();
            else dispose = d;
          })
          .catch(() => {});
      };
      const schedule = () => {
        idle = window.requestIdleCallback
          ? window.requestIdleCallback(load, { timeout: 1000 })
          : window.setTimeout(load, 150);
      };
      const introDone = () =>
        /done|skipped/.test(
          document.querySelector("[data-intro]")?.getAttribute("data-intro") ??
            "skipped",
        );

      const begin = () => {
        if (introDone()) return schedule();
        mo = new MutationObserver(() => {
          if (!introDone()) return;
          mo?.disconnect();
          window.clearTimeout(fallback);
          schedule();
        });
        mo.observe(document.documentElement, {
          subtree: true,
          attributes: true,
          attributeFilter: ["data-intro"],
        });
        // Never starve the effects if the intro does not report.
        fallback = window.setTimeout(() => {
          mo?.disconnect();
          schedule();
        }, 3000);
      };

      if (wide.matches) begin();
      // Rotating a tablet / resizing past 768 px starts the layer late.
      const onWide = () => {
        if (wide.matches && !started) begin();
      };
      wide.addEventListener("change", onWide);

      disposers.push(() => {
        cancelled = true;
        wide.removeEventListener("change", onWide);
        mo?.disconnect();
        window.clearTimeout(fallback);
        if (idle !== undefined) {
          if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
          else window.clearTimeout(idle);
        }
        dispose?.();
      });
    }

    return () => disposers.forEach((d) => d());
  }, []);
  return null;
}
