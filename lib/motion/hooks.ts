"use client";

import { useSyncExternalStore } from "react";

function useMediaQuery(query: string, serverValue: boolean) {
  return useSyncExternalStore(
    (notify) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", notify);
      return () => mql.removeEventListener("change", notify);
    },
    () => window.matchMedia(query).matches,
    () => serverValue,
  );
}

/** True when the user prefers reduced motion. Defaults to true on the server (safe: no motion). */
export function useReducedMotion() {
  return useMediaQuery("(prefers-reduced-motion: reduce)", true);
}

/** True for hover-capable fine pointers (custom cursor etc). False on the server. */
export function useIsFinePointer() {
  return useMediaQuery("(hover: hover) and (pointer: fine)", false);
}
