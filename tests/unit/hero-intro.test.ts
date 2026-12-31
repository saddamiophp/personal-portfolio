import gsap from "gsap";
import { afterEach, describe, expect, it, vi } from "vitest";
import { track } from "@/lib/analytics";
import {
  HERO_INTRO_MAX_SECONDS,
  buildHeroIntro,
} from "@/lib/motion/hero-intro";

describe("hero intro timeline (REQ-002)", () => {
  it("completes within 1.2 s", () => {
    const chars = Array.from({ length: 35 }, () => ({}));
    const tl = buildHeroIntro(gsap, {
      background: {},
      chars,
      fades: [{}, {}],
    });
    expect(tl.duration()).toBeLessThanOrEqual(HERO_INTRO_MAX_SECONDS);
    tl.kill();
  });

  it("only animates opacity/transform properties", () => {
    const seen: string[] = [];
    const tl = {
      from: (_t: unknown, vars: Record<string, unknown>) => {
        seen.push(...Object.keys(vars));
        return tl;
      },
    };
    const fake = { timeline: () => tl } as unknown as typeof gsap;
    buildHeroIntro(fake, { background: {}, chars: [], fades: [{}] });
    const allowed = new Set([
      "opacity",
      "scale",
      "x",
      "y",
      "xPercent",
      "yPercent",
      "duration",
      "stagger",
    ]);
    expect(seen.filter((k) => !allowed.has(k))).toEqual([]);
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
