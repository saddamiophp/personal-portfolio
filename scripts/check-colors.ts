// Fails if a hard-coded hex colour appears in app/components/lib source.
// Tokens live in app/theme.css only. Escape hatch: `// allow-hex` on the line.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOTS = ["app", "components", "lib"];
const EXT = /\.(tsx?|css|mdx?)$/;
const ALLOWED_FILES = new Set([join("app", "theme.css")]);
const HEX =
  /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})\b/;

function* walk(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (EXT.test(name)) yield p;
  }
}

export function findHex(source: string): number[] {
  return source
    .split("\n")
    .flatMap((line, i) =>
      HEX.test(line) && !line.includes("allow-hex") ? [i + 1] : [],
    );
}

if (process.argv[1]?.endsWith("check-colors.ts")) {
  const bad: string[] = [];
  for (const root of ROOTS) {
    for (const file of walk(root)) {
      if (ALLOWED_FILES.has(file)) continue;
      for (const line of findHex(readFileSync(file, "utf8"))) {
        bad.push(`${file}:${line}`);
      }
    }
  }
  if (bad.length) {
    console.error(
      `Hard-coded hex colours found (use tokens from app/theme.css):\n${bad.join("\n")}`,
    );
    process.exit(1);
  }
  console.log("check:colors ok");
}
