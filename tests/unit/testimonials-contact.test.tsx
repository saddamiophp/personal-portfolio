import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ContactView } from "@/components/sections/contact";
import { TestimonialsView } from "@/components/sections/testimonials";
import type { SocialLink, Testimonial } from "@/lib/content-schemas";
import { AUTOPLAY_MS, shouldAutoplay, stepIndex } from "@/lib/carousel";
import {
  copyAnnouncement,
  copyEmail,
  decodeEmail,
  encodeEmail,
  isEmail,
} from "@/lib/email";
import {
  approvedTestimonials,
  hasTestimonialsSection,
} from "@/lib/testimonials";
import { testimonialsSchema } from "@/lib/content-schemas";

const make = (n: number, approved = true): Testimonial => ({
  id: `t${n}`,
  quote: `Quote number ${n}`,
  author: `Author ${n}`,
  title: `Title ${n}`,
  company: `Company ${n}`,
  approved,
});

const EMAIL = "someone@example.com";
const social: SocialLink[] = [
  { kind: "github", url: "https://github.com/someone", label: "GitHub" },
  {
    kind: "linkedin",
    url: "https://www.linkedin.com/in/someone",
    label: "LinkedIn",
  },
  { kind: "email", url: `mailto:${EMAIL}`, label: "Email" },
];

describe("testimonials gating (REQ-008, REQ-025)", () => {
  it("content file validates", () => {
    expect(() => testimonialsSchema.parse([make(1), make(2)])).not.toThrow();
  });

  it("keeps only approved=true entries", () => {
    const list = [make(1), make(2, false), make(3)];
    expect(approvedTestimonials(list).map((t) => t.id)).toEqual(["t1", "t3"]);
  });

  it("caps at 6 entries", () => {
    const list = Array.from({ length: 9 }, (_, i) => make(i));
    expect(approvedTestimonials(list)).toHaveLength(6);
  });

  it("is hidden with fewer than 2 approved (section and nav link)", () => {
    expect(hasTestimonialsSection([])).toBe(false);
    expect(hasTestimonialsSection([make(1)])).toBe(false);
    expect(hasTestimonialsSection([make(1), make(2, false)])).toBe(false);
    expect(hasTestimonialsSection([make(1), make(2)])).toBe(true);
    expect(renderToStaticMarkup(<TestimonialsView items={[make(1)]} />)).toBe(
      "",
    );
  });

  it("never renders unapproved testimonials", () => {
    const html = renderToStaticMarkup(
      <TestimonialsView items={[make(1), make(2), make(3, false)]} />,
    );
    expect(html).toContain('id="testimonials"');
    expect(html).not.toContain("Quote number 3");
  });

  it("shows quote, author, title and company; carousel semantics", () => {
    const html = renderToStaticMarkup(
      <TestimonialsView items={[make(1), make(2)]} />,
    );
    expect(html).toContain("Quote number 1");
    expect(html).toContain("Author 1");
    expect(html).toContain("Title 1, Company 1");
    expect(html).toContain('aria-roledescription="carousel"');
    expect(html).toContain('aria-label="1 of 2"');
  });
});

describe("carousel behaviour (REQ-008)", () => {
  it("wraps around in both directions", () => {
    expect(stepIndex(2, 3, 1)).toBe(0);
    expect(stepIndex(0, 3, -1)).toBe(2);
    expect(stepIndex(0, 0, 1)).toBe(0);
  });

  it("never auto-advances under reduced motion", () => {
    const base = { paused: false, interacting: false, count: 3 };
    expect(shouldAutoplay({ ...base, reducedMotion: true })).toBe(false);
    expect(shouldAutoplay({ ...base, reducedMotion: false })).toBe(true);
  });

  it("stops when paused, interacted with, or a single item", () => {
    const base = {
      reducedMotion: false,
      paused: false,
      interacting: false,
      count: 3,
    };
    expect(shouldAutoplay({ ...base, paused: true })).toBe(false);
    expect(shouldAutoplay({ ...base, interacting: true })).toBe(false);
    expect(shouldAutoplay({ ...base, count: 1 })).toBe(false);
    expect(AUTOPLAY_MS).toBeGreaterThanOrEqual(5000);
  });

  it("server render defaults to reduced motion (no autoplay, no pause control)", () => {
    const html = renderToStaticMarkup(
      <TestimonialsView items={[make(1), make(2)]} />,
    );
    expect(html).toContain('data-autoplay="false"');
  });
});

describe("email obfuscation and copy (REQ-009, REQ-025)", () => {
  it("round-trips", () => {
    expect(decodeEmail(encodeEmail(EMAIL))).toBe(EMAIL);
    expect(decodeEmail("%%%not base64")).toBe("");
  });

  it("validates email shape", () => {
    expect(isEmail(EMAIL)).toBe(true);
    expect(isEmail("[[TODO-OWNER]]")).toBe(false);
  });

  it("raw HTML has no plain-text address or mailto", () => {
    const html = renderToStaticMarkup(
      <ContactView email={EMAIL} social={social} />,
    );
    expect(html).not.toContain(EMAIL);
    expect(html).not.toContain("mailto:");
    expect(html).not.toContain("example.com");
    expect(html).toContain(encodeEmail(EMAIL).length ? 'id="contact"' : "");
  });

  it("copy writes the address, fires analytics once and announces success", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const onCopied = vi.fn();
    const status = await copyEmail(EMAIL, writeText, onCopied);
    expect(writeText).toHaveBeenCalledWith(EMAIL);
    expect(onCopied).toHaveBeenCalledTimes(1);
    expect(status).toBe("copied");
    expect(copyAnnouncement(status)).toMatch(/copied/i);
  });

  it("copy failure does not fire analytics and announces failure", async () => {
    const onCopied = vi.fn();
    const status = await copyEmail(
      EMAIL,
      () => Promise.reject(new Error("denied")),
      onCopied,
    );
    expect(status).toBe("failed");
    expect(onCopied).not.toHaveBeenCalled();
    expect(copyAnnouncement(status)).toMatch(/failed/i);
    expect(copyAnnouncement("idle")).toBe("");
  });
});

describe("contact links (REQ-009)", () => {
  const html = renderToStaticMarkup(
    <ContactView email={EMAIL} social={social} />,
  );

  it("LinkedIn and GitHub open in a new tab with noopener", () => {
    for (const url of [
      "https://github.com/someone",
      "https://www.linkedin.com/in/someone",
    ]) {
      const a = html.match(new RegExp(`<a[^>]*href="${url}"[^>]*>`))?.[0] ?? "";
      expect(a).toContain('target="_blank"');
      expect(a).toContain("noopener");
    }
  });

  it("has one h2, a closing CTA and no form", () => {
    expect(html.match(/<h2/g)).toHaveLength(1);
    expect(html).toContain("Let&#x27;s build it.");
    expect(html).not.toContain("<form");
  });

  it("skips placeholder links", () => {
    const out = renderToStaticMarkup(
      <ContactView
        email="[[TODO-OWNER]]"
        social={[
          { kind: "linkedin", url: "[[TODO-OWNER]]", label: "LinkedIn" },
        ]}
      />,
    );
    expect(out).not.toContain("LinkedIn");
  });
});
