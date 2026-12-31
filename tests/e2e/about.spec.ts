import { existsSync } from "node:fs";
import { expect, test } from "@playwright/test";

test("about timeline content is visible with reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#about");
  const items = page.locator(
    "#about ol[aria-label='Experience timeline'] > li",
  );
  expect(await items.count()).toBeGreaterThan(0);
  for (const li of await items.all()) await expect(li).toBeVisible();
});

test("about timeline is in the server HTML (no JS needed)", async ({
  request,
}) => {
  const html = await (await request.get("/")).text();
  expect(html).toContain("Experience timeline");
});

test("GET /resume.pdf is a PDF when the file exists", async ({ request }) => {
  test.skip(!existsSync("public/resume.pdf"), "owner has not supplied resume");
  const res = await request.get("/resume.pdf");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("application/pdf");
});

test("download button is hidden when resumeUrl is empty", async ({ page }) => {
  test.skip(existsSync("public/resume.pdf"), "resume supplied");
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Download resume" })).toHaveCount(
    0,
  );
});
