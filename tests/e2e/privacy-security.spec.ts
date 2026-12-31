import { expect, test } from "@playwright/test";
import { requires } from "./support/features";
import { settle, trackErrors, trackExternal } from "./support/helpers";

test("[REQ-024.1] security headers: CSP, HSTS, nosniff, referrer, frame-ancestors", async ({
  request,
}) => {
  const h = (await request.get("/")).headers();
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["content-security-policy"]).toContain("default-src 'self'");
  expect(h["strict-transport-security"]).toMatch(/max-age=\d{7,}/);
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(h["x-powered-by"]).toBeUndefined();
});

test("[REQ-019.2] [REQ-025.3] no cookies are set and no unexpected third-party requests", async ({
  page,
  context,
  baseURL,
}) => {
  const external = trackExternal(page, new URL(baseURL!).origin);
  await page.goto("/");
  await page.getByRole("link", { name: "View projects" }).click();
  await page.waitForLoadState("networkidle");
  expect(await context.cookies()).toEqual([]);
  // Documented third parties only (Vercel analytics / speed insights, same-origin proxied).
  const allowed = [
    /vercel-insights\.com/,
    /vercel-scripts\.com/,
    /vitals\.vercel/,
  ];
  expect(external.filter((u) => !allowed.some((r) => r.test(u)))).toEqual([]);
});

test("[REQ-012.4] [REQ-021] home page loads with no console errors", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  // /_vercel/* scripts exist only on Vercel; locally they 404 by design.
  expect(
    errors.filter((e) => !/_vercel|status of 404|MIME type/.test(e)),
  ).toEqual([]);
});

test("[REQ-007.4] [REQ-024.2] no secret-shaped values in the served HTML", async ({
  request,
}) => {
  const html = await (await request.get("/")).text();
  expect(html).not.toMatch(/sk-ant-[A-Za-z0-9_-]{10,}/);
  expect(html).not.toMatch(
    /ANTHROPIC_API_KEY|UPSTASH_REDIS_REST_TOKEN|KV_REST_API_TOKEN/,
  );
});

test("[REQ-025.2] footer contains a privacy note about the demo and analytics", async ({
  page,
}) => {
  requires("privacyNote");
  await page.goto("/");
  const note = page.locator("footer #privacy");
  await expect(note).toContainText(/no cookies/i);
  await expect(note).toContainText(/analytics/i);
  await expect(note).toContainText(/demo/i);
});

test("[REQ-019.1] custom analytics event is emitted for Try-agent clicks", async ({
  page,
}) => {
  requires("analytics");
  await page.goto("/");
  await settle(page);
  await page.evaluate(() => {
    const w = window as unknown as { __ev: string[] };
    w.__ev = [];
    window.addEventListener("portfolio:analytics", (e) =>
      w.__ev.push((e as CustomEvent).detail.name),
    );
  });
  await page.getByRole("link", { name: "Try my agent" }).click();
  const events = await page.evaluate(
    () => (window as unknown as { __ev: string[] }).__ev,
  );
  expect(events).toContain("try_agent_click");
});
