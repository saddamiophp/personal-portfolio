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
  await hydrated(page);
  await page
    .waitForSelector("[data-intro='done'],[data-intro='skipped']", {
      state: "attached",
      timeout: 5000,
    })
    .catch(() => {});
}

/**
 * Wait until React has hydrated (MotionProvider sets html[data-hydrated]).
 * Before that, server-rendered controls are inert: a click or `fill` would be
 * lost, and React resets a controlled input to its initial value on hydration.
 * Slow engines (WebKit, Firefox, remote staging) hydrate later, so interacting
 * tests must wait for this instead of racing it.
 */
export async function hydrated(page: Page) {
  await page.waitForFunction(
    () => document.documentElement.dataset.hydrated === "true",
  );
}

/**
 * Hero intro duration in ms, measured inside the page (performance.now() when
 * data-intro became "playing" until it became "done"). Measuring from the test
 * runner would also count Playwright's polling/RPC latency, which on slow
 * engines and remote runs is hundreds of ms and unrelated to the animation.
 * Call before `page.goto`.
 */
export async function trackIntro(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __intro: Record<string, number> };
    w.__intro = {};
    const read = () =>
      document.querySelector("[data-intro]")?.getAttribute("data-intro");
    const record = () => {
      const s = read();
      if (s && !(s in w.__intro)) w.__intro[s] = performance.now();
    };
    document.addEventListener("DOMContentLoaded", () => {
      record();
      new MutationObserver(record).observe(document.documentElement, {
        subtree: true,
        attributes: true,
        attributeFilter: ["data-intro"],
      });
    });
  });
  return async () => {
    await page.waitForFunction(
      () =>
        "done" in
        (window as unknown as { __intro: Record<string, number> }).__intro,
      undefined,
      { timeout: 10_000 },
    );
    const t = await page.evaluate(
      () => (window as unknown as { __intro: Record<string, number> }).__intro,
    );
    return t.done! - t.playing!;
  };
}
