import { expect, test, type Page } from "@playwright/test";
import { hydrated } from "./support/helpers";

/**
 * UI tests for the agent demo against a MOCKED API (REQ-006, REQ-007, REQ-021),
 * so they do not depend on the live LLM or rate-limit state.
 */
const frame = (e: unknown) => `data: ${JSON.stringify(e)}\n\n`;

const RUN = [
  { type: "step", agent: "planner", status: "start", detail: "Routing" },
  {
    type: "step",
    agent: "planner",
    status: "done",
    detail: "projects + skills",
  },
  { type: "step", agent: "projects", status: "start", detail: "" },
  { type: "step", agent: "skills", status: "start", detail: "" },
  { type: "step", agent: "projects", status: "done", detail: "" },
  { type: "step", agent: "skills", status: "done", detail: "" },
  { type: "step", agent: "writer", status: "start", detail: "" },
  { type: "token", agent: "writer", text: "Mocked " },
  { type: "token", agent: "writer", text: "answer." },
  { type: "step", agent: "writer", status: "done", detail: "" },
  { type: "done", usage: { inputTokens: 1, outputTokens: 1 } },
];

async function mockStatus(page: Page, mode: "live" | "replay" = "live") {
  await page.route("**/api/demo/status", (r) =>
    r.fulfill({ json: { mode, remainingForYou: 5 } }),
  );
}

async function mockLive(page: Page) {
  await mockStatus(page);
  await page.route("**/api/demo/run", (r) =>
    r.fulfill({
      status: 200,
      contentType: "text/event-stream",
      body: RUN.map(frame).join(""),
    }),
  );
}

test("[REQ-006] suggested prompt streams planner, specialist and writer steps, then the answer", async ({
  page,
}) => {
  await mockLive(page);
  await page.goto("/#demo");
  await hydrated(page);
  await page.locator("#demo [data-testid='suggested-prompt']").first().click();
  const demo = page.locator("#demo");
  for (const agent of ["planner", "specialist", "writer"]) {
    await expect(demo.locator(`[data-agent='${agent}']`).first()).toBeVisible();
  }
  await expect(demo.locator("[data-testid='final-answer']")).toHaveText(
    "Mocked answer.",
  );
  await expect(demo.locator("[data-node='writer']")).toHaveAttribute(
    "data-status",
    "done",
  );
  await expect(demo.getByText("Replay mode", { exact: true })).toHaveCount(0);
});

test("[REQ-006] input over 300 characters is blocked client-side with a friendly message", async ({
  page,
}) => {
  await mockLive(page);
  let posted = false;
  await page.route("**/api/demo/run", (r) => {
    posted = true;
    return r.abort();
  });
  await page.goto("/#demo");
  await hydrated(page);
  const input = page.locator("#demo input[type='text']");
  await input.fill("x".repeat(301));
  const submit = page
    .locator("#demo")
    .getByRole("button", { name: /run agents/i });
  await expect(submit).toBeDisabled();
  await expect(page.locator("#demo [data-testid='input-error']")).toContainText(
    /300.*shorten/i,
  );
  await input.press("Enter");
  expect(posted).toBe(false);
  // Exactly 300 is allowed.
  await input.fill("x".repeat(300));
  await expect(submit).toBeEnabled();
});

test("[REQ-007] a 429 plays a labelled replay with no raw error shown", async ({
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
  await page.locator("#demo [data-testid='suggested-prompt']").first().click();
  const demo = page.locator("#demo");
  await expect(demo.getByTestId("replay-label")).toContainText("Replay mode");
  await expect(demo.locator("[data-testid='final-answer']")).not.toBeEmpty({
    timeout: 20_000,
  });
  await expect(demo).not.toContainText(
    /\b429\b|rate_limited|exception|stack ?trace/i,
  );
});

test("[REQ-007] an in-stream fallback event plays the replay for its replayId", async ({
  page,
}) => {
  await mockStatus(page);
  await page.route("**/api/demo/run", (r) =>
    r.fulfill({
      status: 200,
      contentType: "text/event-stream",
      body:
        frame(RUN[0]) +
        frame({ type: "fallback", reason: "budget", replayId: "s2" }),
    }),
  );
  await page.goto("/#demo");
  await hydrated(page);
  await page.locator("#demo [data-testid='suggested-prompt']").first().click();
  await expect(
    page.locator("#demo [data-testid='replay-label']"),
  ).toContainText("Replay mode");
  await expect(
    page.locator("#demo [data-testid='replay-label']"),
  ).toContainText("AI and full-stack");
});

test("[REQ-007] status 'replay' is shown up front and runs play the replay", async ({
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
  await expect(page.locator("#demo [data-testid='demo-status']")).toContainText(
    "Replay mode",
  );
  await page.locator("#demo [data-testid='suggested-prompt']").first().click();
  await expect(
    page.locator("#demo [data-testid='final-answer']"),
  ).not.toBeEmpty({
    timeout: 20_000,
  });
  expect(posted).toBe(false);
});

test("[REQ-021] progress goes through a single polite live region", async ({
  page,
}) => {
  await mockLive(page);
  await page.goto("/#demo");
  await hydrated(page);
  const live = page.locator("#demo [aria-live='polite']");
  await expect(live).toHaveCount(1);
  await page.locator("#demo [data-testid='suggested-prompt']").first().click();
  await expect(live).toHaveText("Answer ready.");
});

test("[REQ-021] fully keyboard operable and the input keeps its native caret", async ({
  page,
}) => {
  await mockLive(page);
  await page.goto("/#demo");
  await hydrated(page);
  const input = page.locator("#demo input[type='text']");
  await input.focus();
  await input.pressSequentially("Hello agents");
  await expect(input).toHaveValue("Hello agents");
  expect(
    await input.evaluate((el) => {
      const s = getComputedStyle(el);
      return { cursor: s.cursor, caret: s.caretColor };
    }),
  ).toMatchObject({ cursor: "text" });
  await input.press("Enter");
  await expect(page.locator("#demo [data-testid='final-answer']")).toHaveText(
    "Mocked answer.",
  );
});

test("[REQ-020] the agent graph loads as a separate script chunk", async ({
  page,
}) => {
  await mockLive(page);
  const scripts: string[] = [];
  page.on("response", (res) => {
    if (res.url().includes("/_next/static/") && res.url().endsWith(".js"))
      scripts.push(res.url());
  });
  await page.goto("/");
  await page.evaluate(() => document.getElementById("demo")?.scrollIntoView());
  await expect(page.locator("#demo [data-testid='agent-graph']")).toBeVisible();
  expect(scripts.length).toBeGreaterThan(1);
  const bodies = await Promise.all(
    scripts.map(async (u) => (await page.request.get(u)).text()),
  );
  // The graph markup (data-node) lives in exactly one chunk, apart from the page code.
  expect(bodies.filter((t) => t.includes("data-node"))).toHaveLength(1);
});
