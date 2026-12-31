import { afterEach, describe, expect, it } from "vitest";
import { isPreviewDeployment } from "../e2e/support/helpers";
import { buildRc } from "../../scripts/lighthouse-staging";

const saved = { ...process.env };
afterEach(() => {
  process.env = { ...saved };
});

describe("isPreviewDeployment (FAC-79)", () => {
  it("is false locally and for production-style hosts", () => {
    delete process.env.PREVIEW_DEPLOYMENT;
    delete process.env.BASE_URL;
    expect(isPreviewDeployment()).toBe(false);
    process.env.BASE_URL = "https://example.com";
    expect(isPreviewDeployment()).toBe(false);
    process.env.BASE_URL = "https://personal-portfolio.vercel.app";
    expect(isPreviewDeployment()).toBe(false);
  });
  it("is true for deployment-hash and branch preview hosts", () => {
    delete process.env.PREVIEW_DEPLOYMENT;
    process.env.BASE_URL =
      "https://personal-portfolio-5ilpm9him-team.vercel.app";
    expect(isPreviewDeployment()).toBe(true);
    process.env.BASE_URL =
      "https://personal-portfolio-git-fix-x-team.vercel.app";
    expect(isPreviewDeployment()).toBe(true);
  });
  it("honours the explicit override", () => {
    process.env.PREVIEW_DEPLOYMENT = "1";
    expect(isPreviewDeployment()).toBe(true);
    process.env.PREVIEW_DEPLOYMENT = "0";
    process.env.BASE_URL =
      "https://personal-portfolio-5ilpm9him-team.vercel.app";
    expect(isPreviewDeployment()).toBe(false);
  });
});

describe("buildRc", () => {
  const base = {
    ci: { collect: { settings: { formFactor: "mobile" } }, assert: { a: 1 } },
  };
  it("adds the bypass header only when a secret is given", () => {
    const none = JSON.stringify(buildRc(base, "https://x.test"));
    expect(none).not.toContain("x-vercel-protection-bypass");
    const rc = buildRc(base, "https://x.test", "s3cret");
    expect(rc.ci.collect).toMatchObject({
      url: ["https://x.test"],
      settings: {
        formFactor: "mobile",
        extraHeaders: { "x-vercel-protection-bypass": "s3cret" },
      },
    });
    expect(rc.ci.assert).toEqual({ a: 1 });
  });
});
