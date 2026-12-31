import { expect, test } from "@playwright/test";

test("skip link is first in tab order and works (REQ-011)", async ({
  page,
  browserName,
}) => {
  test.skip(browserName === "webkit", "Safari tabs only to form controls");
  await page.goto("/");
  await page.waitForLoadState("networkidle"); // wait for hydration
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to content" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main")).toBeFocused();
});

test.describe("desktop nav", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("activating a link scrolls, focuses the heading and marks it current", async ({
    page,
  }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle"); // wait for hydration
    const nav = page.getByRole("navigation", { name: "Primary" });
    await nav.getByRole("link", { name: "Projects" }).click();
    await expect(page.locator("#projects-heading")).toBeFocused();
    await expect(page).toHaveURL(/#projects$/);
    await expect(nav.getByRole("link", { name: "Projects" })).toHaveAttribute(
      "aria-current",
      "true",
    );
    await expect(nav.locator("[aria-current]")).toHaveCount(1);
  });

  test("aria-current follows scrolling", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle"); // wait for hydration
    await page.evaluate(() =>
      document.getElementById("skills")!.scrollIntoView(),
    );
    await expect(
      page
        .getByRole("navigation", { name: "Primary" })
        .getByRole("link", { name: "Skills" }),
    ).toHaveAttribute("aria-current", "true");
  });
});

test.describe("mobile menu", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("traps focus, closes on Esc and restores focus to the toggle", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === "webkit", "Safari tabs only to form controls");
    await page.goto("/");
    await page.waitForLoadState("networkidle"); // wait for hydration
    const toggle = page.locator('button[aria-controls="mobile-menu"]');
    await toggle.focus();
    await page.keyboard.press("Enter");
    const menu = page.getByRole("dialog", { name: "Site menu" });
    await expect(menu).toBeVisible();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    // Tab repeatedly: focus never leaves the menu or its toggle.
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab");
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
    await expect(page.getByRole("button", { name: "Open menu" })).toBeFocused();
  });

  test("choosing a link closes the menu and focuses the heading", async ({
    page,
  }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle"); // wait for hydration
    await page.getByRole("button", { name: "Open menu" }).click();
    await page
      .getByRole("dialog", { name: "Site menu" })
      .getByRole("link", { name: "Contact" })
      .click();
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(page.locator("#contact-heading")).toBeFocused();
  });
});

test("SEO: head metadata, JSON-LD, one h1 (REQ-017, REQ-018)", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle"); // wait for hydration
  await expect(page).toHaveTitle(/AI Engineer/);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    /.{40,}/,
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    /^https?:\/\/[^/]+\/?$/,
  );
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    /opengraph-image/,
  );
  await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute(
    "content",
    /twitter-image/,
  );
  await expect(page.locator("h1")).toHaveCount(1);
  const raw = await page
    .locator('script[type="application/ld+json"]')
    .textContent();
  const ld = JSON.parse(raw!);
  expect(ld["@type"]).toBe("Person");
  expect(Array.isArray(ld.sameAs)).toBe(true);
  expect(ld.url).toMatch(/^https?:\/\//);
});

test("sitemap, robots and OG image are served", async ({ request }) => {
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  expect(await sitemap.text()).toContain("<urlset");
  const robots = await request.get("/robots.txt");
  expect(robots.status()).toBe(200);
  expect(await robots.text()).toMatch(/Sitemap: https?:\/\/.+\/sitemap\.xml/);
  for (const path of ["/opengraph-image", "/twitter-image"]) {
    const img = await request.get(path);
    expect(img.status()).toBe(200);
    expect(img.headers()["content-type"]).toContain("image/png");
  }
});

test("404 is branded, returns 404 and links home (REQ-011)", async ({
  page,
}) => {
  const res = await page.goto("/does-not-exist");
  expect(res?.status()).toBe(404);
  await expect(page.locator("h1")).toHaveCount(1);
  const home = page.getByRole("link", { name: "Back to home" });
  await expect(home).toHaveAttribute("href", "/");
  const bg = await page.evaluate(
    () => getComputedStyle(document.body).backgroundColor,
  );
  expect(bg).not.toBe("rgba(0, 0, 0, 0)");
  await home.click();
  await expect(page).toHaveURL(/\/$/);
});

test("no cookies are set and the footer carries the privacy note (REQ-025)", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle"); // wait for hydration
  await page.getByRole("link", { name: "Try my agent" }).click();
  expect(await context.cookies()).toEqual([]);
  const note = page.locator("footer #privacy");
  await expect(note).toContainText(/no cookies/i);
  await expect(note).toContainText(/analytics/i);
  await expect(note).toContainText(/demo/i);
});
