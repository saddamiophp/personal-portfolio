import { describe, expect, it } from "vitest";
import { loadContent } from "@/lib/content";
import { profileSchema } from "@/lib/content-schemas";

describe("content", () => {
  it("validates in non-production with placeholders", () => {
    expect(() => loadContent({})).not.toThrow();
    expect(() => loadContent({ VERCEL_ENV: "preview" })).not.toThrow();
  });

  it("fails in production while placeholders remain", () => {
    expect(() => loadContent({ VERCEL_ENV: "production" })).toThrow(
      /TODO-OWNER.*content\/profile/,
    );
  });

  it("names the field for an invalid value", () => {
    const r = profileSchema.safeParse({ email: "not-an-email" });
    expect(r.success).toBe(false);
    expect(JSON.stringify(r.error?.issues)).toContain("email");
  });
});
