import { expect, test } from "@playwright/test";
import { requires } from "./support/features";

test.describe("about + experience (REQ-003)", () => {
  test.beforeEach(() => requires("about"));

  test("[REQ-003.1] bio is at most 120 words", async ({ page }) => {
    await page.goto("/");
    const bio = await page.locator("#about [data-testid='bio']").innerText();
    expect(bio.trim().split(/\s+/).length).toBeLessThanOrEqual(120);
  });

  test("[REQ-003.2] every experience entry has role, company, dates, 1-3 highlights", async ({
    page,
  }) => {
    await page.goto("/");
    const entries = page.locator("#about [data-testid='experience-entry']");
    expect(await entries.count()).toBeGreaterThan(0);
    for (const e of await entries.all()) {
      await expect(e.locator("[data-field='role']")).not.toBeEmpty();
      await expect(e.locator("[data-field='company']")).not.toBeEmpty();
      await expect(e.locator("[data-field='dates']")).not.toBeEmpty();
      const n = await e.locator("li").count();
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(3);
    }
  });

  test("[REQ-003.3] timeline is in reverse chronological order", async ({
    page,
  }) => {
    await page.goto("/");
    const starts = await page
      .locator("#about [data-testid='experience-entry']")
      .evaluateAll((els) => els.map((e) => e.getAttribute("data-start") ?? ""));
    expect(starts).toEqual([...starts].sort().reverse());
  });

  test("[REQ-003.4] [REQ-012.3] timeline fully visible with reduced motion", async ({
    browser,
  }) => {
    const ctx = await browser.newContext({ reducedMotion: "reduce" });
    const page = await ctx.newPage();
    await page.goto("/");
    for (const e of await page
      .locator("#about [data-testid='experience-entry']")
      .all()) {
      await expect(e).toHaveCSS("opacity", "1");
    }
    await ctx.close();
  });
});

test.describe("skills (REQ-004)", () => {
  test.beforeEach(() => requires("skills"));

  test("[REQ-004.1] at least three categories incl. AI Engineering and Full-Stack", async ({
    page,
  }) => {
    await page.goto("/");
    const cats = await page
      .locator("#skills [data-testid='skill-category'] h3")
      .allInnerTexts();
    expect(cats.length).toBeGreaterThanOrEqual(3);
    expect(cats.join("|")).toMatch(/AI Engineering/);
    expect(cats.join("|")).toMatch(/Full-Stack/);
  });

  test("[REQ-004.2] tile visualisation animates once at 30% visibility", async ({
    page,
  }) => {
    await page.goto("/");
    const tile = page.locator("#skills [data-testid='skill-category']").first();
    await expect(tile).toHaveAttribute("data-animated", "false");
    await tile.scrollIntoViewIfNeeded();
    await expect(tile).toHaveAttribute("data-animated", "true");
    await page.evaluate(() => window.scrollTo(0, 0));
    await tile.scrollIntoViewIfNeeded();
    await expect(tile).toHaveAttribute("data-animated", "true");
  });

  test("[REQ-004.3] every skill name and level is exposed as text", async ({
    page,
  }) => {
    await page.goto("/");
    const items = page.locator("#skills [data-testid='skill-item']");
    expect(await items.count()).toBeGreaterThan(0);
    for (const i of await items.all()) {
      expect((await i.innerText()).trim().length).toBeGreaterThan(3);
    }
  });

  test("[REQ-004.4] collapses to 1-2 columns under 768 px with no overflow", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 400, height: 800 });
    await page.goto("/");
    const cols = await page
      .locator("#skills [data-testid='skill-category']")
      .evaluateAll(
        (els) =>
          new Set(els.map((e) => Math.round(e.getBoundingClientRect().left)))
            .size,
      );
    expect(cols).toBeLessThanOrEqual(2);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

test.describe("projects (REQ-005)", () => {
  test.beforeEach(() => requires("projects"));

  const cards = "#projects [data-testid='project-card']";

  test("[REQ-005.1] 6 to 9 project cards render", async ({ page }) => {
    await page.goto("/");
    const n = await page.locator(cards).count();
    expect(n).toBeGreaterThanOrEqual(6);
    expect(n).toBeLessThanOrEqual(9);
  });

  test("[REQ-005.2] each card has a link opening in a new tab with rel=noopener", async ({
    page,
  }) => {
    await page.goto("/");
    for (const c of await page.locator(cards).all()) {
      const links = c.locator("a[target='_blank']");
      expect(await links.count()).toBeGreaterThan(0);
      for (const l of await links.all()) {
        await expect(l).toHaveAttribute("rel", /noopener/);
        await expect(l).toHaveAttribute("href", /^https:\/\//);
      }
    }
  });

  test("[REQ-005.3] AI filter shows only ai/both; All restores", async ({
    page,
  }) => {
    await page.goto("/");
    const all = await page.locator(cards).count();
    await page.getByRole("button", { name: /^AI$/ }).click();
    for (const c of await page.locator(`${cards}:visible`).all()) {
      expect(await c.getAttribute("data-category")).toMatch(/^(ai|both)$/);
    }
    await page.getByRole("button", { name: /^All$/ }).click();
    await expect(page.locator(`${cards}:visible`)).toHaveCount(all);
  });

  test("[REQ-005.4] hover effect also appears on keyboard focus", async ({
    page,
  }) => {
    await page.goto("/#projects");
    const first = page.locator(cards).first();
    await first.locator("a").first().focus();
    await expect(first).toHaveAttribute("data-active", "true");
  });
});

test.describe("testimonials (REQ-008)", () => {
  test.beforeEach(() => requires("testimonials"));

  test("[REQ-008.1] [REQ-008.4] only approved testimonials render, with all fields", async ({
    page,
  }) => {
    await page.goto("/");
    const items = page.locator("#testimonials [data-testid='testimonial']");
    const n = await items.count();
    expect(n).toBeGreaterThanOrEqual(2);
    expect(n).toBeLessThanOrEqual(6);
    for (const i of await items.all()) {
      for (const f of ["quote", "author", "title", "company"]) {
        await expect(i.locator(`[data-field='${f}']`)).not.toBeEmpty();
      }
    }
  });

  test("[REQ-008.3] visible pause control; no auto-advance with reduced motion", async ({
    browser,
  }) => {
    const ctx = await browser.newContext({ reducedMotion: "reduce" });
    const page = await ctx.newPage();
    await page.goto("/");
    await expect(
      page
        .locator("#testimonials")
        .getByRole("button", { name: /pause|play/i }),
    ).toBeVisible();
    const before = await page
      .locator("#testimonials [data-active='true']")
      .innerText();
    await page.waitForTimeout(6000);
    const after = await page
      .locator("#testimonials [data-active='true']")
      .innerText();
    expect(after).toBe(before);
    await ctx.close();
  });
});

test("[REQ-008.2] testimonials section and its nav link are absent when fewer than 2 are approved", async ({
  page,
}) => {
  await page.goto("/");
  const section = page.locator("#testimonials");
  if ((await section.count()) === 0) {
    await expect(page.locator('a[href="#testimonials"]')).toHaveCount(0);
  } else {
    expect(
      await section.locator('[data-testid="testimonial"]').count(),
    ).toBeGreaterThanOrEqual(2);
  }
});

test.describe("contact (REQ-009)", () => {
  test.beforeEach(() => requires("contact"));

  test("[REQ-009.4] email is not in the raw HTML source as plain text", async ({
    request,
  }) => {
    const html = await (await request.get("/")).text();
    expect(html).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.-]+/);
  });

  test("[REQ-009.1] email link is a mailto with the configured address", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator("#contact a[href^='mailto:']")).toHaveAttribute(
      "href",
      /^mailto:[^@\s]+@[^@\s]+\.[^@\s]+$/,
    );
  });

  test("[REQ-009.2] copy button copies the email and announces confirmation", async ({
    page,
    context,
    browserName,
  }) => {
    test.skip(
      browserName !== "chromium",
      "clipboard permissions are Chromium-only; covered by manual checklist elsewhere",
    );
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/");
    await page
      .locator("#contact")
      .getByRole("button", { name: /copy/i })
      .click();
    const text = await page.evaluate(() => navigator.clipboard.readText());
    expect(text).toMatch(/^[^@\s]+@[^@\s]+\.[^@\s]+$/);
    await expect(page.locator("#contact [aria-live]")).toContainText(/copied/i);
  });

  test("[REQ-009.3] LinkedIn and GitHub open profiles in a new tab", async ({
    page,
  }) => {
    await page.goto("/");
    for (const host of ["linkedin.com", "github.com"]) {
      const a = page.locator(`#contact a[href*='${host}']`).first();
      await expect(a).toHaveAttribute("target", "_blank");
      await expect(a).toHaveAttribute("rel", /noopener/);
    }
  });
});

test.describe("résumé (REQ-010)", () => {
  test.beforeEach(() => requires("resume"));

  test("[REQ-010.1] /resume.pdf returns 200 application/pdf", async ({
    request,
  }) => {
    const res = await request.get("/resume.pdf");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("application/pdf");
  });

  test("[REQ-010.2] button present in nav and About when a PDF exists", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.getByRole("link", { name: /download r[eé]sum[eé]/i }),
    ).toHaveCount(2);
  });
});
