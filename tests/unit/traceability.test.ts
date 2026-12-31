import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const matrix = readFileSync(join(root, "docs/traceability.md"), "utf8");
const manual = readFileSync(join(root, "docs/manual-checks.md"), "utf8");

// Number of acceptance criteria per requirement in the approved baseline v1.
const CRITERIA: Record<string, number> = {
  "001": 4,
  "002": 4,
  "003": 4,
  "004": 4,
  "005": 4,
  "006": 5,
  "007": 4,
  "008": 4,
  "009": 4,
  "010": 3,
  "011": 4,
  "012": 4,
  "013": 4,
  "014": 4,
  "015": 4,
  "016": 4,
  "017": 4,
  "018": 2,
  "019": 3,
  "020": 4,
  "021": 4,
  "022": 3,
  "023": 3,
  "024": 4,
  "025": 3,
  "026": 3,
  "027": 4,
  "028": 4,
  "029": 4,
  "030": 3,
};

type Row = { id: string; kind: string; where: string };
const rows: Row[] = matrix
  .split("\n")
  .filter((l) => /^\| REQ-\d{3}\.\d+ \|/.test(l))
  .map((l) => {
    const c = l.split(/(?<!\\)\|/).map((s) => s.trim());
    return { id: c[1]!, kind: c[4]!, where: c[5]!.replace(/`/g, "") };
  });

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)],
  );
}
const e2eSources = new Map(
  walk(join(root, "tests/e2e")).map((f) => [f, readFileSync(f, "utf8")]),
);

describe("traceability matrix (REQ-020, 021, 022, 023, 029)", () => {
  it("covers every criterion of REQ-001..REQ-030 exactly once", () => {
    const expected = Object.entries(CRITERIA).flatMap(([r, n]) =>
      Array.from({ length: n }, (_, i) => `REQ-${r}.${i + 1}`),
    );
    expect(rows.map((r) => r.id).sort()).toEqual(expected.sort());
  });

  it("only uses known types", () => {
    for (const r of rows)
      expect(["e2e", "unit", "ci", "manual"], r.id).toContain(r.kind);
  });

  it("every referenced file or manual check exists", () => {
    for (const r of rows) {
      if (r.where.includes("#")) {
        const [file, anchor] = r.where.split("#");
        expect(existsSync(join(root, file!)), `${r.id}: ${file}`).toBe(true);
        expect(manual, `${r.id}: ${anchor}`).toContain(`id="${anchor}"`);
      } else {
        expect(existsSync(join(root, r.where)), `${r.id}: ${r.where}`).toBe(
          true,
        );
      }
    }
  });

  it("every e2e criterion has a Playwright test tagged with its id in the referenced spec", () => {
    for (const r of rows.filter((x) => x.kind === "e2e")) {
      const src = e2eSources.get(join(root, r.where));
      expect(src, `${r.id}: ${r.where}`).toBeDefined();
      expect(src, `${r.id} tag missing in ${r.where}`).toContain(`${r.id}]`);
    }
  });
});
