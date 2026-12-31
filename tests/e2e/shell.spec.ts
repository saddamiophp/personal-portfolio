import { expect, test } from "@playwright/test";

// "testimonials" is omitted: the section is hidden until >= 2 approved testimonials exist (REQ-008).
const ORDER = ["top", "about", "skills", "projects", "demo", "contact"];

test.describe("page shell without JavaScript (REQ-001)", () => {
  test.use({ javaScriptEnabled: false });

  test("renders all sections in order, one h1, one h2 each", async ({
    page,
  }) => {
    await page.goto("/");
    const ids = await page
      .locator("main > section")
      .evaluateAll((els) => els.map((e) => e.id));
    expect(ids).toEqual(ORDER);
    await expect(page.locator("h1")).toHaveCount(1);
    for (const id of ORDER.slice(1)) {
      await expect(page.locator(`#${id} h2`)).toHaveCount(1);
      await expect(page.locator(`#${id} h2`)).toBeVisible();
    }
    await expect(page.locator("footer")).toBeVisible();
  });
});

test("icons are served and referenced in metadata", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute(
    "href",
    /apple-touch-icon\.png/,
  );
  await expect(page.locator('link[rel="icon"]').first()).toBeAttached();
  for (const path of [
    "/favicon.ico",
    "/apple-touch-icon.png",
    "/monogram.svg",
  ]) {
    expect((await request.get(path)).status()).toBe(200);
  }
});
