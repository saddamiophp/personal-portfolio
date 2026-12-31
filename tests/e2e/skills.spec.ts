import { expect, test, type Page } from "@playwright/test";

const tile = (page: Page) => page.locator("#skills .skill-tile").first();

test("skills render as text for every category without JavaScript", async ({
  browser,
}) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto("/");
  await expect(page.locator("#skills h3")).toHaveCount(3);
  await expect(page.locator("#skills").getByText("TypeScript")).toBeVisible();
  await expect(
    page
      .locator("#skills .font-mono", { hasText: /Level\s*3\/5 of 5/ })
      .first(),
  ).toBeAttached();
  await ctx.close();
});

test("tile animates once when 30% visible", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const t = tile(page);
  await expect(t).toHaveAttribute("data-motion", "armed");
  await t.scrollIntoViewIfNeeded();
  await expect(t).toHaveAttribute("data-motion", "done");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.locator("#skills").scrollIntoViewIfNeeded();
  await expect(t).toHaveAttribute("data-motion", "done");
});

test("nothing animates under reduced motion", async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto("/");
  await tile(page).scrollIntoViewIfNeeded();
  await expect(tile(page)).not.toHaveAttribute("data-motion", /.+/);
  const bar = page.locator("#skills .skill-bar").first();
  expect(await bar.evaluate((e) => getComputedStyle(e).transform)).not.toBe(
    "matrix(1, 0, 0, 0, 0, 0)",
  );
  await ctx.close();
});

test("mobile: one column, no horizontal scroll", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const xs = await page
    .locator("#skills .skill-tile")
    .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().x));
  expect(new Set(xs.map(Math.round)).size).toBe(1);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
