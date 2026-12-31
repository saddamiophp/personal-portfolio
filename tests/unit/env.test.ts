import { describe, expect, it } from "vitest";
import { parseEnv } from "@/lib/env";

describe("parseEnv", () => {
  it("applies defaults with an empty environment", () => {
    const env = parseEnv({});
    expect(env.DEMO_MODE).toBe("replay");
    expect(env.DEMO_MONTHLY_BUDGET_USD).toBe(20);
  });

  it("rejects invalid values without echoing them", () => {
    const bad = { UPSTASH_REDIS_REST_URL: "not-a-url-secret" };
    expect(() => parseEnv(bad)).toThrow(/UPSTASH_REDIS_REST_URL/);
    try {
      parseEnv(bad);
    } catch (e) {
      expect(String(e)).not.toContain("not-a-url-secret");
    }
  });
});
