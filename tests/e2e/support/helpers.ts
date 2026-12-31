import type { Page } from "@playwright/test";

export const SECTION_IDS = [
  "top",
  "about",
  "skills",
  "projects",
  "demo",
  "testimonials",
  "contact",
] as const;

/** Sections that always render. "testimonials" sits between demo and contact only when >= 2 are approved (REQ-008). */
export const REQUIRED_SECTION_IDS = SECTION_IDS.filter(
  (id) => id !== "testimonials",
);

export const WIDTHS = [360, 768, 1024, 1440, 2560] as const;

/**
 * True when the suite runs against a Vercel *preview* deployment (not production).
 * Vercel injects its preview toolbar (vercel.live feedback.js) there, which our CSP
 * blocks by design. That is test-environment noise, so it is ignored on previews only.
 * Force with PREVIEW_DEPLOYMENT=1 / 0.
 */
export function isPreviewDeployment(): boolean {
  if (process.env.PREVIEW_DEPLOYMENT)
    return process.env.PREVIEW_DEPLOYMENT === "1";
  const base = process.env.BASE_URL;
  if (!base) return false;
  const host = new URL(base).hostname;
  return /^[^.]+-(?:git-[^.]+|[a-z0-9]{9})-[^.]+\.vercel\.app$/.test(host);
}

const VERCEL_TOOLBAR = /vercel\.live/;

/** Collect console errors and uncaught page errors. */
export function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    // Vercel Analytics/Speed Insights scripts only exist on Vercel; locally they 404.
    if (
      m.location().url.includes("/_vercel/") ||
      m.text().includes("/_vercel/")
    )
      return;
    if (
      isPreviewDeployment() &&
      (VERCEL_TOOLBAR.test(m.location().url) || VERCEL_TOOLBAR.test(m.text()))
    )
      return;
    if (m.type() === "error") errors.push(`console: ${m.text()}`);
  });
  return errors;
}

/** Requests made to any origin other than `origin`. */
export function trackExternal(page: Page, origin: string) {
  const external: string[] = [];
  page.on("request", (r) => {
    const u = r.url();
    if (u.startsWith("data:") || u.startsWith("blob:")) return;
    if (isPreviewDeployment() && VERCEL_TOOLBAR.test(new URL(u).hostname))
      return;
    if (new URL(u).origin !== origin) external.push(u);
  });
  return external;
}

/**
 * Key that moves focus to the next focusable element. WebKit on macOS and
 * Windows skips links with plain Tab (Safari's "Press Tab to highlight each
 * item" is off), so Playwright needs Alt+Tab there. Linux CI uses plain Tab.
 */
export function tabKey(browserName: string): string {
  return browserName === "webkit" && process.platform !== "linux"
    ? "Alt+Tab"
    : "Tab";
}

/**
 * Wait until the page is hydrated and the hero intro animation has finished,
 * so axe contrast checks and clicks do not race mid-animation opacity.
 */
export async function settle(page: Page) {
  await page.waitForLoadState("networkidle");
  await page
    .waitForSelector("[data-intro='done'],[data-intro='skipped']", {
      state: "attached",
      timeout: 5000,
    })
    .catch(() => {});
}
