import { defineConfig, devices } from "@playwright/test";

/** Post-deploy smoke run against a live URL. Requires BASE_URL. */
const baseURL = process.env.BASE_URL;
if (!baseURL) throw new Error("BASE_URL is required for the smoke test");

const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;

export default defineConfig({
  testDir: "tests/e2e",
  testMatch: /smoke\.prod\.spec\.ts/,
  retries: 2,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: {
    baseURL,
    extraHTTPHeaders: bypass
      ? { "x-vercel-protection-bypass": bypass }
      : undefined,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
