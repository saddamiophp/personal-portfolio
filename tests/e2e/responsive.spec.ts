import { expect, test } from "@playwright/test";
import { WIDTHS } from "./support/helpers";

for (const width of WIDTHS) {
  test(`[REQ-022.1] no horizontal overflow at ${width}px (screenshot captured)`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width, height: width < 768 ? 800 : 900 });
    for (const path of ["/", "/does-not-exist"]) {
      await page.goto(path);
      const { scrollWidth, innerWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(
        scrollWidth,
        `${path} overflows at ${width}px`,
      ).toBeLessThanOrEqual(innerWidth);
      const offenders = await page.evaluate(() =>
        Array.from(document.querySelectorAll("body *"))
          .filter(
            (e) => e.getBoundingClientRect().right > window.innerWidth + 1,
          )
          .filter((e) => !e.closest("[aria-hidden='true']"))
          .slice(0, 5)
          .map((e) => e.tagName + "." + (e as HTMLElement).className),
      );
      expect(offenders).toEqual([]);
    }
    await page.goto("/");
    await page.screenshot({
      path: testInfo.outputPath(`home-${width}.png`),
      fullPage: true,
    });
    await testInfo.attach(`home-${width}`, {
      path: testInfo.outputPath(`home-${width}.png`),
      contentType: "image/png",
    });
  });
}

test("[REQ-020.4] raster images are AVIF/WebP with explicit dimensions", async ({
  page,
}) => {
  await page.goto("/");
  const bad = await page.locator("img").evaluateAll((imgs) =>
    imgs
      .map((i) => {
        const img = i as HTMLImageElement;
        const src = img.currentSrc || img.src;
        const raster = /\.(png|jpe?g|gif)(\?|$)/i.test(src);
        const modern =
          /\.(avif|webp)(\?|$)|[?&]url=.*(avif|webp)/i.test(src) ||
          src.includes("/_next/image");
        const sized =
          !!img.getAttribute("width") && !!img.getAttribute("height");
        return { src, ok: (!raster || modern) && sized };
      })
      .filter((x) => !x.ok),
  );
  expect(bad).toEqual([]);
});

test.describe("touch device", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });

  test("[REQ-022.2] hero CTAs are usable by tap without hover", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "View projects" }).tap();
    await expect(page.locator("#projects")).toBeInViewport();
    await page.goto("/");
    await page.getByRole("link", { name: "Try my agent" }).tap();
    await expect(page.locator("#demo")).toBeInViewport();
  });

  test("[REQ-022.2] every link is reachable and tappable (no hover-only content)", async ({
    page,
  }) => {
    await page.goto("/");
    const hoverOnly = await page.evaluate(
      () =>
        Array.from(document.querySelectorAll("a[href], button")).filter((e) => {
          const s = getComputedStyle(e);
          return s.pointerEvents === "none";
        }).length,
    );
    expect(hoverOnly).toBe(0);
  });

  test("[REQ-022.3] no scroll pinning or 3D canvas under 768 px", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator(".pin-spacer")).toHaveCount(0);
    await expect(page.locator("canvas")).toHaveCount(0);
  });
});
