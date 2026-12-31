import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { findTodoMarkers } from "../lib/content-check";
import { loadContent } from "../lib/content";

// 1) Schema-validate all content (throws naming file + field).
// 2) Reject [[TODO-OWNER]] placeholders when VERCEL_ENV=production.
// Placeholders are tolerated everywhere else.
function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

try {
  loadContent();
} catch (e) {
  console.error(e instanceof Error ? e.message : String(e));
  console.error("content:check failed: invalid content.");
  process.exit(1);
}

const files = Object.fromEntries(
  walk("content").map((p) => [p, readFileSync(p, "utf8")]),
);
const hits = findTodoMarkers(files);
const isProd = process.env.VERCEL_ENV === "production";

if (hits.length && isProd) {
  for (const h of hits)
    console.error(`TODO-OWNER placeholder: ${h.file}:${h.line}`);
  console.error(
    `content:check failed: ${hits.length} placeholder(s) in production.`,
  );
  process.exit(1);
}
console.log(
  `content:check ok (${Object.keys(files).length} files, ${hits.length} placeholder(s), VERCEL_ENV=${process.env.VERCEL_ENV ?? "unset"})`,
);
