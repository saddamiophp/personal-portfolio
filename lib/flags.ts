/**
 * Motion feature flags (REQ-030). Each advanced effect is independently
 * switchable at build time with NEXT_PUBLIC_FX_<NAME>=1|0. Defaults below are
 * the shipped state; an effect that breaks a quality gate (Lighthouse, LoAF)
 * stays default-off and is listed on the delivery task with its new milestone.
 *
 * NEXT_PUBLIC_* vars must be read as literal `process.env.X` expressions so
 * Next.js can inline them into the client bundle.
 */
export type FxName =
  | "smoothScroll"
  | "reveals"
  | "pin"
  | "parallax"
  | "timeline"
  | "magnetic"
  | "cursor"
  | "hero3d";

export const FX_DEFAULTS: Record<FxName, boolean> = {
  smoothScroll: true,
  reveals: true,
  pin: true,
  parallax: true,
  timeline: true,
  magnetic: true,
  cursor: true,
  hero3d: true, // lazy chunk, never loaded under 768 px; set NEXT_PUBLIC_FX_HERO_3D=0 to disable
};

export function parseFlag(raw: string | undefined, fallback: boolean): boolean {
  if (raw === "1" || raw === "true") return true;
  if (raw === "0" || raw === "false") return false;
  return fallback;
}

const RAW: Record<FxName, string | undefined> = {
  smoothScroll: process.env.NEXT_PUBLIC_FX_SMOOTH_SCROLL,
  reveals: process.env.NEXT_PUBLIC_FX_REVEALS,
  pin: process.env.NEXT_PUBLIC_FX_PIN,
  parallax: process.env.NEXT_PUBLIC_FX_PARALLAX,
  timeline: process.env.NEXT_PUBLIC_FX_TIMELINE,
  magnetic: process.env.NEXT_PUBLIC_FX_MAGNETIC,
  cursor: process.env.NEXT_PUBLIC_FX_CURSOR,
  hero3d: process.env.NEXT_PUBLIC_FX_HERO_3D,
};

export const fx: Record<FxName, boolean> = Object.fromEntries(
  (Object.keys(FX_DEFAULTS) as FxName[]).map((k) => [
    k,
    parseFlag(RAW[k], FX_DEFAULTS[k]),
  ]),
) as Record<FxName, boolean>;
