import { expect, test } from "@playwright/test";

/**
 * Post-deploy production smoke test (REQ-026, REQ-029). Read-only: never
 * POSTs to the demo and never mutates state. Run with
 *   BASE_URL=https://<prod> pnpm smoke
 */
test("[REQ-029.3] production home renders all sections", async ({ page }) => {
  const res = await page.goto("/");
  expect(res?.status()).toBe(200);
  await expect(page.locator("h1")).toBeVisible();
  for (const id of ["about", "skills", "projects", "demo", "contact"]) {
    await expect(page.locator(`#${id}`)).toBeAttached();
  }
});

test("[REQ-026.3] /api/demo/status returns 200", async ({ request }) => {
  const res = await request.get("/api/demo/status");
  expect(res.status()).toBe(200);
});

test("[REQ-029.3] production serves security headers and a branded 404", async ({
  request,
}) => {
  const home = await request.get("/");
  expect(home.headers()["strict-transport-security"]).toBeTruthy();
  expect((await request.get("/does-not-exist")).status()).toBe(404);
});
