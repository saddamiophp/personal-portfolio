import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { findTodoMarkers } from "../lib/content-check";

// Content-schema check. Per-file Zod schemas are added with the content in M1.
// Placeholders ([[TODO-OWNER]]) are tolerated everywhere except production.
function walk(dir: string): string[] {
  try {
    return readdirSync(dir).flatMap((n) => {
      const p = join(dir, n);
      return statSync(p).isDirectory() ? walk(p) : [p];
    });
  } catch {
    return [];
  }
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
