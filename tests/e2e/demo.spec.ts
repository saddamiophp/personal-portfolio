import { expect, test, type Page } from "@playwright/test";
import { requires } from "./support/features";
import { hydrated, settle } from "./support/helpers";

const frame = (e: unknown) => `data: ${JSON.stringify(e)}\n\n`;

const RUN = [
  { type: "step", agent: "planner", status: "start", detail: "Routing" },
  { type: "step", agent: "planner", status: "done", detail: "projects" },
  { type: "step", agent: "projects", status: "start", detail: "" },
  { type: "step", agent: "projects", status: "done", detail: "" },
  { type: "step", agent: "writer", status: "start", detail: "" },
  { type: "token", agent: "writer", text: "Mocked answer." },
  { type: "step", agent: "writer", status: "done", detail: "" },
  { type: "done", usage: { inputTokens: 1, outputTokens: 1 } },
];

async function mockStatus(page: Page, mode: "live" | "replay" = "live") {
  await page.route("**/api/demo/status", (r) =>
    r.fulfill({ json: { mode, remainingForYou: 5 } }),
  );
}

test.describe("agent demo UI against a mocked API (REQ-006, REQ-007)", () => {
  test.beforeEach(() => requires("demo"));

  test("[REQ-006.1] suggested prompt streams planner/specialist/writer steps and a final answer", async ({
    page,
  }) => {
    await mockStatus(page);
    await page.route("**/api/demo/run", (r) =>
      r.fulfill({
        status: 200,
        contentType: "text/event-stream",
        body: RUN.map(frame).join(""),
      }),
    );
    await page.goto("/#demo");
    await hydrated(page);
    await settle(page);
    await page
      .locator("#demo [data-testid='suggested-prompt']")
      .first()
      .click();
    for (const agent of ["planner", "specialist", "writer"]) {
      await expect(
        page.locator(`#demo [data-agent='${agent}']`).first(),
      ).toBeVisible();
    }
    await expect(page.locator("#demo [data-testid='final-answer']")).toHaveText(
      "Mocked answer.",
    );
  });

  test("[REQ-006.3] input over 300 characters is blocked client-side", async ({
    page,
  }) => {
    await mockStatus(page);
    let posted = false;
    await page.route("**/api/demo/run", (r) => {
      posted = true;
      return r.abort();
    });
    await page.goto("/#demo");
    await hydrated(page);
    await settle(page);
    const input = page.locator("#demo input[type='text']");
    await input.fill("x".repeat(301));
    await expect(
      page.locator("#demo").getByRole("button", { name: /run agents/i }),
    ).toBeDisabled();
    await expect(
      page.locator("#demo [data-testid='input-error']"),
    ).toContainText(/300/);
    await input.press("Enter");
    expect(posted).toBe(false);
  });

  test("[REQ-006.5] streaming progress is announced via a single aria-live region", async ({
    page,
  }) => {
    await mockStatus(page);
    await page.goto("/#demo");
    await hydrated(page);
    await settle(page);
    await expect(page.locator("#demo [aria-live='polite']")).toHaveCount(1);
  });

  test("[REQ-006.4] replayed answers only cite projects present in content files", async ({
    page,
  }) => {
    await mockStatus(page, "replay");
    await page.goto("/#demo");
    await hydrated(page);
    await settle(page);
    // The mode comes from a client fetch after hydration: wait for it so the
    // click plays the replay instead of starting a live run.
    await expect(
      page.locator("#demo [data-testid='demo-status']"),
    ).toContainText("Replay mode");
    await page
      .locator("#demo [data-testid='suggested-prompt']")
      .first()
      .click();
    const answer = page.locator("#demo [data-testid='final-answer']");
    await expect(answer).not.toBeEmpty({ timeout: 20_000 });
    // Grounding against live LLM output is covered by tests/unit/demo-run.test.ts
    // and manual check M-01; here we assert the replay has no unknown-project marker.
    await expect(answer).not.toContainText(/\[\[TODO-OWNER\]\]/);
  });

  test("[REQ-007.1] [REQ-007.3] a 429 plays a labelled replay with no raw error", async ({
    page,
  }) => {
    await mockStatus(page);
    await page.route("**/api/demo/run", (r) =>
      r.fulfill({
        status: 429,
        contentType: "application/json",
        body: JSON.stringify({ error: "rate_limited" }),
      }),
    );
    await page.goto("/#demo");
    await hydrated(page);
    await settle(page);
    await page
      .locator("#demo [data-testid='suggested-prompt']")
      .first()
      .click();
    await expect(
      page.locator("#demo [data-testid='replay-label']"),
    ).toContainText("Replay mode");
    await expect(page.locator("#demo")).not.toContainText(
      /\b429\b|rate_limited|exception|stack ?trace/i,
    );
  });

  test("[REQ-007.2] status 'replay' (spend cap reached) plays a replay without calling the run API", async ({
    page,
  }) => {
    await mockStatus(page, "replay");
    let posted = false;
    await page.route("**/api/demo/run", (r) => {
      posted = true;
      return r.abort();
    });
    await page.goto("/#demo");
    await hydrated(page);
    await settle(page);
    await expect(
      page.locator("#demo [data-testid='demo-status']"),
    ).toContainText("Replay mode");
    await page
      .locator("#demo [data-testid='suggested-prompt']")
      .first()
      .click();
    await expect(
      page.locator("#demo [data-testid='final-answer']"),
    ).not.toBeEmpty({ timeout: 20_000 });
    expect(posted).toBe(false);
  });

  test("[REQ-026.1] forced demo failure leaves the rest of the page working", async ({
    page,
  }) => {
    await page.route("**/api/demo/**", (route) => route.abort());
    await page.goto("/");
    await hydrated(page);
    await page.getByRole("link", { name: "View projects" }).click();
    await expect(page.locator("#projects")).toBeInViewport();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });
});

test.describe("demo API (REQ-006, REQ-007, REQ-024)", () => {
  test.beforeEach(() => requires("demo"));

  test("[REQ-026.3] /api/demo/status returns 200", async ({ request }) => {
    const res = await request.get("/api/demo/status");
    expect(res.status()).toBe(200);
  });

  test("[REQ-006.3] server rejects input over 300 characters with a friendly message", async ({
    request,
    baseURL,
  }) => {
    const res = await request.post("/api/demo/run", {
      headers: { origin: baseURL! },
      data: { prompt: "x".repeat(301) },
    });
    expect(res.status()).toBeGreaterThanOrEqual(400);
    expect(res.status()).toBeLessThan(500);
    expect(await res.text()).not.toMatch(/stack|ZodError|\bat \w+/i);
  });

  test("[REQ-024.3] cross-origin POST is rejected", async ({ request }) => {
    const res = await request.post("/api/demo/run", {
      headers: { origin: "https://evil.example" },
      data: { prompt: "hello" },
    });
    expect([400, 403]).toContain(res.status());
  });

  test("[REQ-024.3] invalid body is rejected", async ({ request, baseURL }) => {
    const res = await request.post("/api/demo/run", {
      headers: { origin: baseURL! },
      data: { nope: 1 },
    });
    expect(res.status()).toBe(400);
  });

  test("[REQ-007.1] 6th run from one IP in 10 minutes yields a fallback event", async ({
    request,
    baseURL,
  }) => {
    test.skip(
      !process.env.DEMO_RATELIMIT_TEST,
      "mutates rate-limit state; run only against a preview/local server with DEMO_RATELIMIT_TEST=1",
    );
    let last = "";
    for (let i = 0; i < 6; i++) {
      const res = await request.post("/api/demo/run", {
        headers: { origin: baseURL!, "x-forwarded-for": "203.0.113.77" },
        data: { prompt: "What has the owner built?" },
      });
      last = await res.text();
    }
    expect(last).toMatch(/fallback|replay/i);
  });
});
