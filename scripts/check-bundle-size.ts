/**
 * REQ-020: first-load JS for "/" must be <= 180 KB gzipped.
 * Reads the prerendered HTML from `.next`, collects every <script src> loaded
 * on first load and sums gzip sizes. Run after `pnpm build`.
 *
 *   tsx scripts/check-bundle-size.ts [--budget-kb 180] [--html .next/server/app/index.html]
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

export function firstLoadScripts(html: string): string[] {
  const srcs = new Set<string>();
  for (const m of html.matchAll(/<script\b([^>]*)>/g)) {
    const attrs = m[1]!;
    // nomodule scripts are legacy polyfills that modern browsers never download.
    if (/\bnomodule\b/i.test(attrs)) continue;
    const src = attrs.match(/\bsrc="([^"]+\.js[^"]*)"/);
    if (src) srcs.add(src[1]!.split("?")[0]!);
  }
  return [...srcs];
}

export function gzipKb(buf: Buffer): number {
  return gzipSync(buf, { level: 9 }).length / 1024;
}

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1]! : fallback;
}

function main() {
  const budget = Number(arg("budget-kb", "180"));
  const htmlPath = arg("html", ".next/server/app/index.html");
  if (!existsSync(htmlPath)) {
    console.error(`Missing ${htmlPath}. Run "pnpm build" first.`);
    process.exit(2);
  }
  const scripts = firstLoadScripts(readFileSync(htmlPath, "utf8"));
  let total = 0;
  const rows: string[] = [];
  for (const s of scripts) {
    const rel = s.replace(/^\/_next\//, "");
    const file = join(".next", rel);
    if (!existsSync(file)) {
      console.error(`Referenced script not found on disk: ${file}`);
      process.exit(2);
    }
    const kb = gzipKb(readFileSync(file));
    total += kb;
    rows.push(`  ${kb.toFixed(1).padStart(7)} KB  ${s}`);
  }
  console.log(rows.join("\n"));
  console.log(
    `First-load JS for / : ${total.toFixed(1)} KB gzipped (budget ${budget} KB, ${scripts.length} scripts)`,
  );
  if (total > budget) {
    console.error(`FAIL: over budget by ${(total - budget).toFixed(1)} KB`);
    process.exit(1);
  }
}

if (process.argv[1] && /check-bundle-size/.test(process.argv[1])) main();
