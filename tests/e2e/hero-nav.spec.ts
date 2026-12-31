import { expect, test } from "@playwright/test";
import { requires } from "./support/features";
import { settle, tabKey } from "./support/helpers";

test.describe("hero (REQ-002)", () => {
  for (const vp of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    test(`[REQ-002.1] name, identities and CTAs visible above the fold at ${vp.width}x${vp.height}`, async ({
      page,
    }) => {
      await page.setViewportSize(vp);
      await page.goto("/");
      await settle(page);
      for (const loc of [
        page.getByRole("heading", { level: 1 }),
        page.locator("[data-hero-headline]"),
        page.getByRole("link", { name: "View projects" }),
        page.getByRole("link", { name: "Try my agent" }),
      ]) {
        await expect(loc).toBeInViewport({ ratio: 1 });
      }
      await expect(page.getByRole("heading", { level: 1 })).not.toBeEmpty();
      await expect(page.locator("[data-hero-headline]")).toContainText(
        "AI Engineer & Full-Stack Developer",
      );
    });
  }

  test("[REQ-002.2] headline is exposed as one accessible phrase", async ({
    page,
  }) => {
    requires("heroMotion");
    await page.goto("/");
    await settle(page);
    const headline = page.locator("[data-hero-headline]");
    await expect(headline).toHaveAttribute(
      "aria-label",
      "AI Engineer & Full-Stack Developer",
    );
    expect(
      await headline.locator("[aria-hidden='true']").count(),
    ).toBeGreaterThan(0);
  });

  test("[REQ-002.2] headline intro completes within 1.2 s (plus runner slack)", async ({
    page,
  }) => {
    requires("heroMotion");
    await page.goto("/");
    await page.waitForSelector("[data-intro='playing'],[data-intro='done']", {
      state: "attached",
    });
    const t0 = Date.now();
    await page.waitForSelector("[data-intro='done']", {
      state: "attached",
      timeout: 5000,
    });
    // The 1.2 s timeline is asserted exactly in tests/unit/hero-intro.test.ts.
    expect(Date.now() - t0).toBeLessThan(1500);
  });

  test("[REQ-002.3] CTAs navigate to #projects and #demo", async ({ page }) => {
    await page.goto("/");
    await settle(page);
    await page.getByRole("link", { name: "View projects" }).click();
    await expect(page).toHaveURL(/#projects$/);
    await expect(page.locator("#projects")).toBeInViewport();
    await page.goto("/");
    await settle(page);
    await page.getByRole("link", { name: "Try my agent" }).click();
    await expect(page).toHaveURL(/#demo$/);
    await expect(page.locator("#demo")).toBeInViewport();
  });

  test("[REQ-002.4] [REQ-021.3] reduced motion: no letter animation", async ({
    browser,
  }) => {
    requires("heroMotion");
    const ctx = await browser.newContext({ reducedMotion: "reduce" });
    const page = await ctx.newPage();
    await page.goto("/");
    await expect(page.locator("[data-intro='skipped']")).toHaveCount(1);
    const headline = page.locator("[data-hero-headline]");
    await expect(headline).toBeVisible();
    await expect(headline.locator("div, span")).toHaveCount(0);
    await ctx.close();
  });
});

test.describe("navigation (REQ-011)", () => {
  test.beforeEach(() => requires("nav"));

  test("[REQ-011.1] link for the section in view has aria-current", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await settle(page);
    await page.evaluate(() =>
      document.getElementById("skills")!.scrollIntoView(),
    );
    const nav = page.getByRole("navigation", { name: "Primary" });
    await expect(nav.getByRole("link", { name: "Skills" })).toHaveAttribute(
      "aria-current",
      "true",
    );
    await expect(nav.locator("[aria-current]")).toHaveCount(1);
  });

  test("[REQ-011.2] nav link scrolls and moves focus to the heading", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await settle(page);
    await page
      .getByRole("navigation", { name: "Primary" })
      .getByRole("link", { name: "Projects" })
      .click();
    await expect(page.locator("#projects")).toBeInViewport();
    await expect(page.locator("#projects-heading")).toBeFocused();
  });

  test("[REQ-011.3] mobile menu traps focus, closes on Esc, restores focus", async ({
    page,
    browserName,
  }) => {
    test.skip(
      browserName === "webkit" && process.platform !== "linux",
      "Playwright WebKit on macOS/Windows cannot Tab to links; verified on Linux CI",
    );
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await settle(page);
    const toggle = page.locator('button[aria-controls="mobile-menu"]');
    await toggle.focus();
    await page.keyboard.press("Enter");
    const menu = page.getByRole("dialog", { name: "Site menu" });
    await expect(menu).toBeVisible();
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press(tabKey(browserName));
      const inside = await page.evaluate(() => {
        const a = document.activeElement;
        return (
          !!a?.closest("#mobile-menu") ||
          a?.getAttribute("aria-controls") === "mobile-menu"
        );
      });
      expect(inside).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(toggle).toBeFocused();
  });

  test("[REQ-011.4] first Tab reveals a working skip link", async ({
    page,
    browserName,
  }) => {
    test.skip(
      browserName === "webkit" && process.platform !== "linux",
      "Playwright WebKit on macOS/Windows cannot Tab to links; verified on Linux CI",
    );
    await page.goto("/");
    await settle(page);
    await page.keyboard.press(tabKey(browserName));
    const skip = page.getByRole("link", { name: /skip to content/i });
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main")).toBeFocused();
  });
});
