import { describe, expect, it } from "vitest";
import { FX_DEFAULTS, parseFlag } from "@/lib/flags";
import {
  canMountCursor,
  canRender3D,
  isLowPower,
  type DeviceInfo,
} from "@/lib/motion/eligibility";
import { cursorStateFor } from "@/components/fx/custom-cursor";

const good: DeviceInfo = {
  reducedMotion: false,
  viewportWidth: 1440,
  hasWebGL: true,
  hardwareConcurrency: 8,
  deviceMemory: 8,
};

describe("feature flags (REQ-030)", () => {
  it("parses explicit values and falls back to the default", () => {
    expect(parseFlag("1", false)).toBe(true);
    expect(parseFlag("true", false)).toBe(true);
    expect(parseFlag("0", true)).toBe(false);
    expect(parseFlag("false", true)).toBe(false);
    expect(parseFlag(undefined, true)).toBe(true);
    expect(parseFlag("garbage", false)).toBe(false);
  });
  it("every effect has a default", () => {
    expect(Object.keys(FX_DEFAULTS).sort()).toEqual(
      [
        "cursor",
        "hero3d",
        "magnetic",
        "parallax",
        "pin",
        "reveals",
        "smoothScroll",
        "timeline",
      ].sort(),
    );
  });
});

describe("3D eligibility (REQ-014)", () => {
  it("renders on a capable desktop", () => {
    expect(canRender3D(good)).toBe(true);
  });
  it.each([
    ["reduced motion", { reducedMotion: true }],
    ["no WebGL", { hasWebGL: false }],
    ["under 768 px", { viewportWidth: 767 }],
    ["save-data", { saveData: true }],
    ["low memory", { deviceMemory: 2 }],
    ["few cores", { hardwareConcurrency: 2 }],
  ])("falls back to the static image for %s", (_n, patch) => {
    expect(canRender3D({ ...good, ...patch })).toBe(false);
  });
  it("treats unknown capabilities as not low power", () => {
    expect(
      isLowPower({
        ...good,
        deviceMemory: undefined,
        hardwareConcurrency: undefined,
      }),
    ).toBe(false);
  });
});

describe("cursor (REQ-013)", () => {
  it("mounts only for fine pointers with motion allowed", () => {
    expect(canMountCursor(true, false)).toBe(true);
    expect(canMountCursor(false, false)).toBe(false);
    expect(canMountCursor(true, true)).toBe(false);
  });
  it("derives state from the hovered element", () => {
    // Minimal Element stub: `closest` matches when any selector token is in `matches`.
    const el = (...matches: string[]) =>
      ({
        closest: (sel: string) =>
          matches.some((m) => sel.includes(m)) ? {} : null,
      }) as unknown as Element;
    expect(cursorStateFor(el())).toBe("default");
    expect(cursorStateFor(el("a, button"))).toBe("link");
    expect(cursorStateFor(el("data-cursor='card'", "a, button"))).toBe("card");
    expect(cursorStateFor(el("textarea", "a, button"))).toBe("text");
    expect(cursorStateFor(null)).toBe("default");
  });
});
