import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { firstLoadScripts, gzipKb } from "../../scripts/check-bundle-size";
import { scanText } from "../../scripts/scan-bundle-secrets";

describe("bundle size script (REQ-020)", () => {
  it("collects every first-load script src once", () => {
    const html =
      '<script src="/_next/static/a.js" async></script><script nomodule src="/_next/static/legacy.js"></script><script src="/_next/static/a.js"></script><script defer src="/_next/static/b.js?v=1"></script><script>inline()</script>';
    expect(firstLoadScripts(html)).toEqual([
      "/_next/static/a.js",
      "/_next/static/b.js",
    ]);
  });
  it("measures gzip size in KB", () => {
    const buf = Buffer.from("x".repeat(100_000));
    expect(gzipKb(buf)).toBeCloseTo(
      gzipSync(buf, { level: 9 }).length / 1024,
      5,
    );
  });
});

describe("client bundle secret scan (REQ-024, REQ-007.4)", () => {
  it("flags API keys, tokens and credentialed Redis URLs", () => {
    expect(scanText("const k='sk-ant-api03-abcdefghijklmnop'")).toContain(
      "Anthropic API key",
    );
    expect(scanText("process.env.ANTHROPIC_API_KEY")).not.toEqual([]);
    expect(scanText("ghp_" + "a".repeat(36))).toContain("GitHub token");
    expect(scanText("rediss://default:s3cretpass@host:6379")).toContain(
      "Redis URL with credentials",
    );
    expect(scanText("-----BEGIN PRIVATE KEY-----")).toContain(
      "Private key block",
    );
  });
  it("flags the literal value of a server env var", () => {
    expect(scanText("x='abcdef123456789'", ["abcdef123456789"])).toContain(
      "server env value",
    );
  });
  it("passes clean code", () => {
    expect(
      scanText("function add(a,b){return a+b}", ["abcdef123456789"]),
    ).toEqual([]);
  });
});
