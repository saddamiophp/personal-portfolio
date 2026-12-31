import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.BASE_URL ?? "http://localhost:3000";
// Remote runs (staging/preview) pay network latency on every navigation and axe scan,
// and Firefox is slowest: give them more time and fewer parallel workers instead of
// the 30 s local defaults (FAC-79).
const remote = !!process.env.BASE_URL;

export default defineConfig({
  testDir: "tests/e2e",
  testIgnore: /smoke\.prod\.spec\.ts/, // post-deploy only: playwright.smoke.config.ts
  fullyParallel: true,
  timeout: remote ? 90_000 : 30_000,
  expect: { timeout: remote ? 15_000 : 5_000 },
  workers: remote ? 2 : undefined,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    trace: "on-first-retry",
    ...(remote ? { navigationTimeout: 60_000, actionTimeout: 20_000 } : {}),
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  webServer: process.env.BASE_URL
    ? undefined
    : {
        command: "pnpm start",
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
});
