import { expect, test, type Page } from "@playwright/test";
import { profile } from "../../content/profile";
import { hydrated, trackIntro } from "./support/helpers";

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
];

const recordEvents = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __ev: string[] };
    w.__ev = [];
    window.addEventListener("portfolio:analytics", (e) =>
      w.__ev.push((e as CustomEvent).detail.name),
    );
  });

for (const vp of VIEWPORTS) {
  test(`hero fits above the fold at ${vp.name} (REQ-002)`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto("/");
    await expect(page.locator("[data-intro='done']")).toHaveCount(1, {
      timeout: 5000,
    });
    const targets = [
      page.getByRole("heading", { level: 1 }),
      page.locator("[data-hero-headline]"),
      page.getByRole("link", { name: "View projects" }),
      page.getByRole("link", { name: "Try my agent" }),
    ];
    for (const t of targets) {
      await expect(t).toBeInViewport({ ratio: 1 });
    }
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      profile.name,
    );
    await expect(page.locator("[data-hero-headline]")).toContainText(
      "AI Engineer & Full-Stack Developer",
    );
  });
}

test("intro completes within 1.2 s and headline is one phrase to AT", async ({
  page,
}) => {
  const introMs = await trackIntro(page);
  await page.goto("/");
  // REQ-002: the intro completes within 1.2 s (300 ms runner slack).
  expect(await introMs()).toBeLessThan(1500);

  const headline = page.locator("[data-hero-headline]");
  await expect(headline).toHaveAttribute(
    "aria-label",
    "AI Engineer & Full-Stack Developer",
  );
  expect(
    await headline.locator("[aria-hidden='true']").count(),
  ).toBeGreaterThan(0);
  const opacities = await headline
    .locator("div, span")
    .evaluateAll((els) => els.map((e) => getComputedStyle(e).opacity));
  expect(opacities.every((o) => o === "1")).toBe(true);
});

test("'View projects' scrolls to #projects", async ({ page }) => {
  await page.goto("/");
  await hydrated(page);
  await page.getByRole("link", { name: "View projects" }).click();
  await expect(page).toHaveURL(/#projects$/);
  await expect(page.locator("#projects")).toBeInViewport();
});

test("'Try my agent' scrolls to #demo and fires the analytics event", async ({
  page,
}) => {
  await page.goto("/");
  // Wait for hydration (HeroMotion leaves "pending") before interacting.
  await page.waitForSelector("[data-intro]:not([data-intro='pending'])", {
    state: "attached",
    timeout: 20000,
  });
  await recordEvents(page);
  await page.getByRole("link", { name: "Try my agent" }).click();
  await expect(page).toHaveURL(/#demo$/);
  await expect(page.locator("#demo")).toBeInViewport();
  expect(
    await page.evaluate(() => (window as unknown as { __ev: string[] }).__ev),
  ).toEqual(["try_agent_click"]);
});

async function loadedScripts(page: Page) {
  const scripts: string[] = [];
  page.on("response", (r) => {
    if (r.request().resourceType() === "script") scripts.push(r.url());
  });
  await page.goto("/");
  await hydrated(page);
  // Lazy chunks start after hydration; wait for the intro outcome, then for the
  // network to go quiet (WebKit reaches "networkidle" before it hydrates).
  await page.waitForSelector("[data-intro='done'],[data-intro='skipped']", {
    state: "attached",
  });
  await page.waitForLoadState("networkidle");
  return scripts;
}

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("no letter animation and SplitText is not loaded", async ({
    page,
    browser,
  }) => {
    const reduced = await loadedScripts(page);
    await expect(page.locator("[data-intro='skipped']")).toHaveCount(1);
    const headline = page.locator("[data-hero-headline]");
    await expect(headline).toBeVisible();
    await expect(headline.locator("div, span")).toHaveCount(0);
    expect(reduced.filter((u) => /splittext/i.test(u))).toEqual([]);

    // Control: with motion allowed, the lazily imported chunk(s) do load.
    const ctx = await browser.newContext({ reducedMotion: "no-preference" });
    const motionPage = await ctx.newPage();
    const motion = await loadedScripts(motionPage);
    await ctx.close();
    expect(motion.filter((u) => !reduced.includes(u)).length).toBeGreaterThan(
      0,
    );
  });
});
