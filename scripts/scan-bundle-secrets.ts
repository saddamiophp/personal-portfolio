/**
 * REQ-024 / REQ-007: the built client bundles must not contain API keys,
 * Redis tokens, or the values of server-side env vars. Run after `pnpm build`.
 *
 *   tsx scripts/scan-bundle-secrets.ts [dir ...]   (default: .next/static public)
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

export const PATTERNS: Array<{ name: string; re: RegExp }> = [
  { name: "Anthropic API key", re: /sk-ant-[A-Za-z0-9_-]{10,}/ },
  { name: "OpenAI-style key", re: /sk-[A-Za-z0-9]{32,}/ },
  { name: "GitHub token", re: /\bgh[pousr]_[A-Za-z0-9]{30,}\b/ },
  { name: "AWS access key id", re: /\bAKIA[0-9A-Z]{16}\b/ },
  {
    name: "Private key block",
    re: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  },
  {
    name: "Upstash/Redis REST token var",
    re: /(UPSTASH_REDIS_REST_TOKEN|KV_REST_API_TOKEN|REDIS_URL|ANTHROPIC_API_KEY)/,
  },
  {
    name: "Redis URL with credentials",
    re: /rediss?:\/\/[^\s"':]+:[^\s"'@]+@/,
  },
];

const SERVER_ENV_NAMES = [
  "ANTHROPIC_API_KEY",
  "UPSTASH_REDIS_REST_TOKEN",
  "KV_REST_API_TOKEN",
  "KV_REST_API_URL",
  "UPSTASH_REDIS_REST_URL",
  "GITHUB_TOKEN",
];

export function scanText(text: string, envValues: string[] = []): string[] {
  const hits: string[] = [];
  for (const p of PATTERNS) if (p.re.test(text)) hits.push(p.name);
  for (const v of envValues)
    if (v && v.length >= 12 && text.includes(v)) hits.push("server env value");
  return hits;
}

function* walk(dir: string): Generator<string> {
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return;
  }
  for (const e of entries) {
    const p = join(dir, e);
    const s = statSync(p);
    if (s.isDirectory()) yield* walk(p);
    else if (/\.(js|mjs|css|html|json|txt|map)$/.test(e)) yield p;
  }
}

function main() {
  const dirs = process.argv.slice(2).length
    ? process.argv.slice(2)
    : [".next/static", "public"];
  const envValues = SERVER_ENV_NAMES.map((n) => process.env[n] ?? "");
  let files = 0;
  const failures: string[] = [];
  for (const d of dirs) {
    for (const f of walk(d)) {
      files++;
      const hits = scanText(readFileSync(f, "utf8"), envValues);
      for (const h of hits) failures.push(`${f}: ${h}`);
    }
  }
  console.log(`Scanned ${files} client files in ${dirs.join(", ")}`);
  if (files === 0) {
    console.error("No files scanned; did you run pnpm build?");
    process.exit(2);
  }
  if (failures.length) {
    console.error("Secrets found in client bundle:\n" + failures.join("\n"));
    process.exit(1);
  }
  console.log("OK: no secrets found");
}

if (process.argv[1] && /scan-bundle-secrets/.test(process.argv[1])) main();
