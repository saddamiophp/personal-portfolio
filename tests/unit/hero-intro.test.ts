import { afterEach, describe, expect, it, vi } from "vitest";
import { track } from "@/lib/analytics";
import { HERO_INTRO_MAX_SECONDS, planHeroIntro } from "@/lib/motion/hero-intro";

describe("hero intro plan (REQ-002)", () => {
  it("completes within 1.2 s", () => {
    const { totalSeconds } = planHeroIntro(35, 2);
    expect(totalSeconds).toBeLessThanOrEqual(HERO_INTRO_MAX_SECONDS);
  });

  it("stays within 1.2 s for any headline length", () => {
    for (const n of [1, 2, 10, 35, 80]) {
      expect(planHeroIntro(n, 2).totalSeconds).toBeLessThanOrEqual(
        HERO_INTRO_MAX_SECONDS,
      );
    }
  });

  it("plans one step per element", () => {
    const { steps } = planHeroIntro(5, 2);
    expect(steps.filter((s) => s.target === "char")).toHaveLength(5);
    expect(steps.filter((s) => s.target === "fade")).toHaveLength(2);
    expect(steps.filter((s) => s.target === "background")).toHaveLength(1);
  });

  it("only animates opacity and transform", () => {
    const { steps } = planHeroIntro(8, 2);
    for (const s of steps) {
      expect(Object.keys(s.from).sort()).toEqual(["opacity", "transform"]);
    }
  });
});

describe("track", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("dispatches a CustomEvent and forwards to window.va", () => {
    const dispatchEvent = vi.fn();
    const va = vi.fn();
    vi.stubGlobal("window", { dispatchEvent, va });
    vi.stubGlobal(
      "CustomEvent",
      class {
        constructor(
          public type: string,
          public init: unknown,
        ) {}
      },
    );
    track("try_agent_click");
    expect(dispatchEvent).toHaveBeenCalledTimes(1);
    expect(dispatchEvent.mock.calls[0][0].type).toBe("portfolio:analytics");
    expect(va).toHaveBeenCalledWith("event", { name: "try_agent_click" });
  });

  it("is a no-op without a window (SSR)", () => {
    expect(() => track("try_agent_click")).not.toThrow();
  });
});
