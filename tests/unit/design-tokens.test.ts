import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { findHex } from "../../scripts/check-colors";

const css = readFileSync("app/theme.css", "utf8");

function token(name: string): string {
  const m = css.match(new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`missing token ${name}`);
  return m[1];
}

function lum(hex: string) {
  const c = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
export function ratio(a: string, b: string) {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const surfaces = ["base", "surface", "surface-2"];

describe("theme tokens (REQ-015)", () => {
  it("defines the SRD 5.6 palette", () => {
    expect(token("base")).toBe("#07070b");
    expect(token("surface")).toBe("#0e0e15");
    expect(token("surface-2")).toBe("#15151f");
    expect(token("ink")).toBe("#ededf2");
    expect(token("muted")).toBe("#9a9ab0");
    expect(token("violet")).toBe("#7c5cff");
    expect(token("cyan")).toBe("#22d3ee");
    expect(token("warm")).toBe("#f5b14c");
  });

  // Text tokens must reach WCAG AA (4.5:1) on every surface.
  for (const fg of ["ink", "muted", "violet-text", "cyan", "warm"]) {
    for (const bg of surfaces) {
      it(`${fg} on ${bg} meets AA`, () => {
        expect(ratio(token(fg), token(bg))).toBeGreaterThanOrEqual(4.5);
      });
    }
  }

  // Primary button: dark text over both ends of the accent gradient.
  for (const end of ["violet", "cyan"]) {
    it(`base text on ${end} (primary button) meets AA`, () => {
      expect(ratio(token("base"), token(end))).toBeGreaterThanOrEqual(4.5);
    });
  }
});

describe("hex colour check", () => {
  it("flags hex literals and honours allow-hex", () => {
    expect(findHex('const c = "#fff";')).toEqual([1]);
    expect(findHex('className="text-ink"\nstyle="#7c5cff"')).toEqual([2]);
    expect(findHex('x = "#abcdef"; // allow-hex')).toEqual([]);
    expect(findHex('<a href="#projects">')).toEqual([]);
  });
});
