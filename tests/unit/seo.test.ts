import { afterEach, describe, expect, it, vi } from "vitest";
import type { Profile, SocialLink } from "@/lib/content-schemas";
import { buildPersonJsonLd, serializeJsonLd } from "@/lib/seo";
import { NAV_ITEMS, resolveSiteUrl } from "@/lib/site";

describe("resolveSiteUrl (REQ-018: one site-URL setting)", () => {
  it("prefers NEXT_PUBLIC_SITE_URL and strips trailing slashes", () => {
    expect(
      resolveSiteUrl({
        NEXT_PUBLIC_SITE_URL: "https://example.dev/",
        VERCEL_PROJECT_PRODUCTION_URL: "x.vercel.app",
      }),
    ).toBe("https://example.dev");
  });
  it("adds https to a bare hostname", () => {
    expect(resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: "example.dev" })).toBe(
      "https://example.dev",
    );
  });
  it("falls back to the Vercel production URL, then localhost", () => {
    expect(
      resolveSiteUrl({ VERCEL_PROJECT_PRODUCTION_URL: "x.vercel.app" }),
    ).toBe("https://x.vercel.app");
    expect(resolveSiteUrl({})).toBe("http://localhost:3000");
  });
});

describe("nav items", () => {
  it("match the page section order after the hero", () => {
    expect(NAV_ITEMS.map((n) => n.id)).toEqual([
      "about",
      "skills",
      "projects",
      "demo",
      "testimonials",
      "contact",
    ]);
  });
});

const profile = {
  name: "Ada Lovelace",
  headline: "AI Engineer & Full-Stack Developer",
  valueProp: "I build agents.",
} as Profile;
const social: SocialLink[] = [
  { kind: "github", url: "https://github.com/ada", label: "GitHub" },
  { kind: "linkedin", url: "[[TODO-OWNER]]", label: "LinkedIn" },
  { kind: "email", url: "mailto:ada@example.dev", label: "Email" },
];

describe("buildPersonJsonLd", () => {
  it("emits a schema.org Person with only real sameAs links", () => {
    const ld = buildPersonJsonLd(profile, social, "https://example.dev");
    expect(ld["@context"]).toBe("https://schema.org");
    expect(ld["@type"]).toBe("Person");
    expect(ld.name).toBe("Ada Lovelace");
    expect(ld.url).toBe("https://example.dev");
    expect(ld.sameAs).toEqual(["https://github.com/ada"]);
  });
  it("never emits placeholders", () => {
    const ld = buildPersonJsonLd(
      { ...profile, name: "[[TODO-OWNER]]", valueProp: "[[TODO-OWNER]]" },
      social,
      "https://example.dev",
    );
    expect(JSON.stringify(ld)).not.toContain("TODO");
  });
  it("escapes < so the JSON cannot close the script tag", () => {
    const out = serializeJsonLd({ a: "</script><script>x" });
    expect(out).not.toContain("<");
    expect(JSON.parse(out).a).toBe("</script><script>x");
  });
});

describe("robots and sitemap", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("sitemap lists the home page on the configured site URL", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://example.dev");
    vi.resetModules();
    const { default: sitemap } = await import("@/app/sitemap");
    expect(sitemap().map((e) => e.url)).toEqual(["https://example.dev/"]);
  });

  it("robots allows production and points at the sitemap", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://example.dev");
    vi.stubEnv("VERCEL_ENV", "production");
    vi.resetModules();
    const { default: robots } = await import("@/app/robots");
    const r = robots();
    expect(r.sitemap).toBe("https://example.dev/sitemap.xml");
    expect(JSON.stringify(r.rules)).toContain('"allow":"/"');
  });

  it("robots blocks crawling on preview deployments", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.resetModules();
    const { default: robots } = await import("@/app/robots");
    expect(JSON.stringify(robots().rules)).toContain('"disallow":"/"');
  });
});
