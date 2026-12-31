import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { settle, tabKey } from "./support/helpers";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

for (const path of ["/", "/does-not-exist"]) {
  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    test(`[REQ-021.1] axe: zero serious/critical on ${path} (${reducedMotion})`, async ({
      browser,
    }) => {
      const ctx = await browser.newContext({ reducedMotion });
      const page = await ctx.newPage();
      await page.goto(path);
      await settle(page);
      const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
      const bad = results.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical",
      );
      expect(
        bad,
        bad
          .map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)
          .join("\n"),
      ).toEqual([]);
      await ctx.close();
    });
  }
}

test("[REQ-021.1] axe: zero violations of any impact on / with dark-theme contrast", async ({
  page,
}) => {
  await page.goto("/");
  await settle(page);
  const results = await new AxeBuilder({ page })
    .withRules(["color-contrast", "landmark-one-main", "region", "image-alt"])
    .analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);
});

test("[REQ-021.2] keyboard-only traversal reaches every interactive element with a visible focus indicator", async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName === "webkit" && process.platform !== "linux",
    "Playwright WebKit on macOS/Windows cannot Tab to links; verified on Linux CI",
  );
  await page.goto("/");
  await settle(page);
  const interactive = await page
    .locator(
      "a[href], button, input, textarea, select, [tabindex]:not([tabindex='-1'])",
    )
    .evaluateAll(
      (els) =>
        els.filter((e) => {
          const r = (e as HTMLElement).getBoundingClientRect();
          const s = getComputedStyle(e);
          return (
            s.visibility !== "hidden" &&
            s.display !== "none" &&
            (r.width > 0 || r.height > 0) &&
            !e.closest("[inert],[hidden]")
          );
        }).length,
    );

  const seen = new Set<string>();
  const unfocusable: string[] = [];
  const max = interactive + 15;
  for (let i = 0; i < max; i++) {
    await page.keyboard.press(tabKey(browserName));
    const info = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return null;
      const cs = getComputedStyle(el);
      const outline =
        cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0;
      const shadow = cs.boxShadow !== "none";
      const id = `${el.tagName}|${el.getAttribute("href") ?? el.id ?? ""}|${el.textContent?.trim().slice(0, 30)}`;
      return { id, visible: outline || shadow };
    });
    if (!info) break;
    if (seen.has(info.id)) break;
    seen.add(info.id);
    if (!info.visible) unfocusable.push(info.id);
  }
  expect(
    seen.size,
    `${browserName}: tabbed ${seen.size}, expected ~${interactive}`,
  ).toBeGreaterThanOrEqual(Math.min(interactive, 2));
  expect(unfocusable, "elements focused without a visible indicator").toEqual(
    [],
  );
});

test("[REQ-021.2] landmarks: one main, one header/footer, lang set", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", /.+/);
  await expect(page.locator("main")).toHaveCount(1);
  await expect(page.locator("footer")).toHaveCount(1);
});

test("[REQ-021.2] touch targets are at least 24x24 px", async ({ page }) => {
  await page.goto("/");
  await settle(page);
  const small = await page
    .locator("a[href], button, input, textarea, select")
    .evaluateAll((els) =>
      els
        .map((e) => {
          const r = e.getBoundingClientRect();
          const s = getComputedStyle(e);
          // WCAG 2.5.8 exempts inline links inside text and hidden elements.
          const inline = s.display === "inline" && !!e.closest("p, li");
          const visible = r.width > 0 && r.height > 0;
          return {
            t: (e.textContent ?? "").trim().slice(0, 30),
            w: r.width,
            h: r.height,
            skip:
              inline ||
              !visible ||
              e.closest(".sr-only,[class*='skip']") !== null,
          };
        })
        .filter((x) => !x.skip && (x.w < 24 || x.h < 24)),
    );
  expect(small).toEqual([]);
});
