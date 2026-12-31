/**
 * REQ-020 / REQ-029: run Lighthouse CI (mobile profile, budgets from lighthouserc.json)
 * against a remote URL, sending the Vercel Deployment Protection bypass header when
 * VERCEL_AUTOMATION_BYPASS_SECRET is set (SEC-002).
 *
 *   BASE_URL=https://<staging>.vercel.app VERCEL_AUTOMATION_BYPASS_SECRET=... pnpm lhci:staging
 *
 * Reports (JSON + HTML) are written to ./lhci-report; the process exits non-zero if a
 * budget is missed. lhci runs through `pnpm dlx` (pinned) rather than as a devDependency
 * because its dependency tree fails `pnpm audit --audit-level=high`.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

type Rc = { ci: Record<string, Record<string, unknown>> };

/** Merge the committed budgets with the target URL and (optional) bypass header. */
export function buildRc(base: Rc, url: string, bypass?: string): Rc {
  const collect = base.ci.collect ?? {};
  const settings = (collect.settings ?? {}) as Record<string, unknown>;
  return {
    ci: {
      ...base.ci,
      collect: {
        ...collect,
        url: [url],
        settings: {
          ...settings,
          // Legacy --headless breaks trace recording (NO_NAVSTART) on current Chrome.
          chromeFlags: "--headless=new --no-sandbox",
          ...(bypass
            ? { extraHeaders: { "x-vercel-protection-bypass": bypass } }
            : {}),
        },
      },
      upload: { target: "filesystem", outputDir: "lhci-report" },
    },
  };
}

function main() {
  const url = process.env.BASE_URL ?? process.argv[2];
  if (!url) {
    console.error("BASE_URL (or a URL argument) is required");
    process.exit(2);
  }
  const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
  if (!bypass) {
    console.warn(
      "VERCEL_AUTOMATION_BYPASS_SECRET not set: a protected preview will return 401 to Lighthouse.",
    );
  }
  const base = JSON.parse(readFileSync("lighthouserc.json", "utf8")) as Rc;
  mkdirSync(".lighthouseci", { recursive: true });
  const rcPath = join(".lighthouseci", "lighthouserc.remote.json"); // gitignored: may hold the secret
  writeFileSync(rcPath, JSON.stringify(buildRc(base, url, bypass)));
  const r = spawnSync(
    "pnpm",
    ["dlx", "@lhci/cli@0.15.1", "autorun", `--config=${rcPath}`],
    { stdio: "inherit", shell: process.platform === "win32" },
  );
  process.exit(r.status ?? 1);
}

if (process.argv[1]?.endsWith("lighthouse-staging.ts")) main();
