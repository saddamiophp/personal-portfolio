"use client";

import { useEffect } from "react";
import { fx } from "@/lib/flags";
import { startScrollEffects } from "@/lib/motion/scroll-effects";

const ANY_SCROLL_FX =
  fx.smoothScroll || fx.reveals || fx.pin || fx.parallax || fx.timeline;

/** Mounts the scroll storytelling layer (REQ-012). Renders nothing. */
export function ScrollEffects() {
  useEffect(() => {
    if (!ANY_SCROLL_FX) return;
    let dispose: (() => void) | undefined;
    let cancelled = false;
    // Defer past first paint so GSAP/Lenis never compete with LCP.
    const start = () =>
      startScrollEffects()
        .then((d) => {
          if (cancelled) d();
          else dispose = d;
        })
        .catch(() => document.documentElement.classList.remove("js-motion"));
    const id = window.requestIdleCallback
      ? window.requestIdleCallback(start, { timeout: 500 })
      : window.setTimeout(start, 100);
    return () => {
      cancelled = true;
      if (window.cancelIdleCallback) window.cancelIdleCallback(id as number);
      else clearTimeout(id as number);
      dispose?.();
    };
  }, []);
  return null;
}
