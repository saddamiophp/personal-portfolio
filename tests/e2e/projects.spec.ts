import { expect, test } from "@playwright/test";

test.describe("projects bento grid (REQ-005)", () => {
  test("filters re-flow the grid and All restores it", async ({ page }) => {
    await page.goto("/#projects");
    const cards = page.getByTestId("project-card");
    const total = await cards.count();
    expect(total).toBeGreaterThanOrEqual(6);
    expect(total).toBeLessThanOrEqual(9);

    await page.getByRole("button", { name: "AI", exact: true }).click();
    await expect
      .poll(async () =>
        cards.evaluateAll((els) =>
          els.every((e) =>
            ["ai", "both"].includes(e.getAttribute("data-category")!),
          ),
        ),
      )
      .toBe(true);

    await page.getByRole("button", { name: "All", exact: true }).click();
    await expect(cards).toHaveCount(total);
  });

  test("links open in a new tab with noopener and are keyboard-reachable", async ({
    page,
  }) => {
    await page.goto("/#projects");
    const links = page.locator("#projects article a[href]");
    expect(await links.count()).toBeGreaterThan(0);
    for (const l of await links.all()) {
      await expect(l).toHaveAttribute("target", "_blank");
      await expect(l).toHaveAttribute("rel", /noopener/);
    }
    await links.first().focus();
    await expect(page.locator("#projects article[data-active]")).toHaveCount(1);
    await expect(page.getByTestId("project-spotlight").first()).toBeAttached();
  });
});
