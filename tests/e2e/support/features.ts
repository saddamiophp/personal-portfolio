import { test } from "@playwright/test";

/**
 * Feature gates for acceptance tests (QA, FAC-71).
 *
 * The suite is written against the approved requirements. Features that are not
 * built yet (M1+) are listed as `false` so their tests are reported as
 * "fixme" (visible in the report) instead of failing CI. Flip a flag to `true`
 * in the same PR that lands the feature. Run with ACCEPTANCE_STRICT=1 to ignore
 * every gate and run everything (required before the M1 production launch,
 * REQ-030).
 */
export const features = {
  nav: true, // REQ-011 header, mobile menu, skip link
  heroMotion: true, // REQ-002 kinetic headline
  about: false, // REQ-003 bio, timeline
  skills: false, // REQ-004 animated bento
  projects: false, // REQ-005 cards + filters
  demo: true, // REQ-006/007 agent demo + /api/demo/*
  testimonials: false, // REQ-008
  contact: false, // REQ-009
  resume: false, // REQ-010
  scroll: false, // REQ-012 Lenis/GSAP
  cursor: false, // REQ-013 custom cursor
  three: false, // REQ-014 R3F hero element
  seo: true, // REQ-017 metadata, sitemap, robots, JSON-LD
  analytics: true, // REQ-019
  privacyNote: true, // REQ-025 footer note
} as const;

export type Feature = keyof typeof features;

const strict = process.env.ACCEPTANCE_STRICT === "1";

/** Call inside a test or beforeEach: marks the test fixme while the feature is unbuilt. */
export function requires(feature: Feature) {
  test.fixme(
    !strict && !features[feature],
    `feature "${feature}" not built yet (see tests/e2e/support/features.ts)`,
  );
}
