import { expect, test } from "@playwright/test";
import { requires } from "./support/features";
import { REQUIRED_SECTION_IDS, SECTION_IDS } from "./support/helpers";

test.describe("page structure", () => {
  test("[REQ-001.1] renders all sections in the specified order", async ({
    page,
  }) => {
    await page.goto("/");
    const ids = await page
      .locator("main > section")
      .evaluateAll((els) => els.map((e) => e.id));
    // Testimonials is optional (REQ-008.2); every other section is required, in order.
    expect(ids).toEqual(
      SECTION_IDS.filter((id) => ids.includes(id) || id !== "testimonials"),
    );
    await expect(page.locator("footer")).toBeVisible();
  });

  for (const id of ["projects", "demo", "contact"]) {
    test(`[REQ-001.2] /#${id} scrolls directly to the section`, async ({
      page,
    }) => {
      await page.goto(`/#${id}`);
      await expect(page.locator(`#${id}`)).toBeInViewport({ timeout: 5000 });
    });
  }

  test("[REQ-001.3] each section has a single h2 and ids are unique", async ({
    page,
  }) => {
    await page.goto("/");
    const ids = await page
      .locator("[id]")
      .evaluateAll((e) => e.map((x) => x.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of REQUIRED_SECTION_IDS.slice(1)) {
      await expect(page.locator(`#${id} h2`)).toHaveCount(1);
    }
  });

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });
    test("[REQ-001.4] [REQ-023.3] all section text and links render", async ({
      page,
    }) => {
      await page.goto("/");
      for (const id of REQUIRED_SECTION_IDS) {
        await expect(page.locator(`#${id}`)).toBeVisible();
      }
      for (const id of REQUIRED_SECTION_IDS.slice(1)) {
        await expect(page.locator(`#${id} h2`)).toBeVisible();
      }
      await expect(page.locator("[data-hero-headline]")).toContainText(
        "AI Engineer & Full-Stack Developer",
      );
      await expect(
        page.getByRole("link", { name: "View projects" }),
      ).toBeVisible();
      await expect(
        page.getByRole("link", { name: "Try my agent" }),
      ).toBeVisible();
    });
  });
});

test.describe("404 page", () => {
  test("[REQ-018.1] unknown route returns 404", async ({ request }) => {
    const res = await request.get("/does-not-exist");
    expect(res.status()).toBe(404);
  });

  test("[REQ-018.2] 404 uses the dark design-system base and links home", async ({
    page,
  }) => {
    await page.goto("/does-not-exist");
    await expect(page.locator('a[href="/"]').first()).toBeVisible();
    const bg = await page.evaluate(
      () => getComputedStyle(document.body).backgroundColor,
    );
    expect(bg).not.toBe("rgba(0, 0, 0, 0)");
    expect(bg).not.toBe("rgb(255, 255, 255)");
  });
});

test.describe("SEO (REQ-017)", () => {
  test.beforeEach(() => requires("seo"));

  test("[REQ-017.4] exactly one h1 and valid JSON-LD Person", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator("h1")).toHaveCount(1);
    const blocks = await page
      .locator('script[type="application/ld+json"]')
      .allTextContents();
    const people = blocks
      .map((b) => JSON.parse(b))
      .filter((j) => j["@type"] === "Person");
    expect(people).toHaveLength(1);
    expect(people[0].sameAs.length).toBeGreaterThan(0);
  });

  test("[REQ-017.2] sitemap.xml and robots.txt return 200 with the site URL", async ({
    request,
  }) => {
    for (const path of ["/sitemap.xml", "/robots.txt"]) {
      const res = await request.get(path);
      expect(res.status()).toBe(200);
      expect(await res.text()).toMatch(/https?:\/\//);
    }
  });

  test("[REQ-017.3] title, description, canonical and OG/Twitter metadata present", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/.+/);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      /.{20,}/,
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      /^https?:\/\//,
    );
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      /^https?:\/\//,
    );
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
      "content",
      /.+/,
    );
  });
});

test("[REQ-015.3] favicon, apple-touch-icon and monogram are served and referenced", async ({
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
