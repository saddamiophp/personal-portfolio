import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ResumeButton } from "@/components/about/resume-button";
import { profileSchema, experienceSchema } from "@/lib/content-schemas";
import { ANALYTICS_EVENT_NAME, track } from "@/lib/analytics";
import { formatRange, sortExperience } from "@/lib/experience";

const base = {
  name: "A",
  headline: "H",
  valueProp: "V",
  bio: "word ".repeat(120).trim(),
  stats: [],
  email: "a@example.com",
  monogram: "AB",
};

describe("profile bio and resume (REQ-003)", () => {
  it("accepts a 120-word bio and rejects 121", () => {
    expect(profileSchema.safeParse(base).success).toBe(true);
    expect(
      profileSchema.safeParse({ ...base, bio: base.bio + " extra" }).success,
    ).toBe(false);
  });

  it("allows an empty or absolute-path resumeUrl only", () => {
    for (const resumeUrl of ["", "/resume.pdf", undefined]) {
      expect(profileSchema.safeParse({ ...base, resumeUrl }).success).toBe(
        true,
      );
    }
    expect(
      profileSchema.safeParse({ ...base, resumeUrl: "javascript:alert(1)" })
        .success,
    ).toBe(false);
  });
});

describe("experience", () => {
  const e = (id: string, start: string, end?: string) => ({
    id,
    role: "r",
    company: "c",
    start,
    end,
    highlights: ["h"],
    tags: [],
  });

  it("sorts reverse chronologically with current roles first", () => {
    const sorted = sortExperience([
      e("old", "2015-01", "2018-01"),
      e("mid", "2018-02", "2021-01"),
      e("now", "2021-02"),
    ]);
    expect(sorted.map((x) => x.id)).toEqual(["now", "mid", "old"]);
  });

  it("formats ranges", () => {
    expect(formatRange("2021-02")).toBe("Feb 2021 – Present");
    expect(formatRange("2018-02", "2021-01")).toBe("Feb 2018 – Jan 2021");
  });

  it("requires 1-3 highlights", () => {
    const ok = (n: number) =>
      experienceSchema.safeParse([
        { ...e("x", "2020-01"), highlights: Array(n).fill("h") },
      ]).success;
    expect([ok(0), ok(1), ok(3), ok(4)]).toEqual([false, true, true, false]);
  });
});

describe("ResumeButton (REQ-010)", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("renders nothing when resumeUrl is empty or missing", () => {
    expect(renderToStaticMarkup(<ResumeButton href="" />)).toBe("");
    expect(renderToStaticMarkup(<ResumeButton />)).toBe("");
  });

  it("links to the resume when present", () => {
    const html = renderToStaticMarkup(<ResumeButton href="/resume.pdf" />);
    expect(html).toContain('href="/resume.pdf"');
    expect(html).toContain("Download resume");
  });

  it("track() emits a resume-download event", () => {
    const dispatchEvent = vi.fn();
    const va = vi.fn();
    class CE {
      constructor(
        public type: string,
        public init: unknown,
      ) {}
    }
    vi.stubGlobal("CustomEvent", CE);
    vi.stubGlobal("window", { dispatchEvent, va });
    track("resume-download");
    expect(dispatchEvent.mock.calls[0][0]).toMatchObject({
      type: ANALYTICS_EVENT_NAME,
      init: { detail: { name: "resume-download" } },
    });
    expect(va).toHaveBeenCalledWith("event", { name: "resume-download" });
  });
});
