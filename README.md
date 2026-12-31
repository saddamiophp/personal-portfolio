# personal-portfolio

Personal portfolio (AI Engineer & Full-Stack Developer). Next.js (App Router) + React 19 + TypeScript strict + Tailwind CSS v4, hosted on Vercel.

## Getting started

```bash
pnpm install
pnpm dev            # http://localhost:3000
```

Requires Node >= 20.19 and pnpm 9 (`packageManager` is pinned).

## Scripts

| Script               | Purpose                                                               |
| -------------------- | --------------------------------------------------------------------- |
| `pnpm lint`          | ESLint                                                                |
| `pnpm typecheck`     | `tsc --noEmit`                                                        |
| `pnpm format:check`  | Prettier check                                                        |
| `pnpm content:check` | Content check; fails on `[[TODO-OWNER]]` when `VERCEL_ENV=production` |
| `pnpm test`          | Vitest unit tests (`tests/unit`)                                      |
| `pnpm build`         | Production build                                                      |
| `pnpm test:e2e`      | Playwright + axe on Chromium/Firefox/WebKit (`tests/e2e`)             |
| `pnpm lhci`          | Lighthouse CI (`BASE_URL`/`--collect.url`), REQ-020 budgets           |

## Layout

`app/` routes · `components/{layout,sections,ui,three,demo}/` · `lib/` (incl. `env.ts`, Zod-validated server-only env) · `content/` typed content · `public/` · `scripts/` · `tests/`.

## Environment variables

Copy nothing secret into the repo. Variables are validated in `lib/env.ts` (server only). See that file for the list; set them in Vercel per environment. Use separate, low-limit credentials for Preview and Development (SEC-002).

## CI/CD

- `.github/workflows/ci.yml`: install (frozen lockfile) → lint → format → typecheck → content check → Vitest → build → `pnpm audit --audit-level=high`; Playwright e2e + axe on 3 browsers; Lighthouse CI against the Vercel preview URL on PRs.
- Vercel: preview deploy per PR (URL commented on the PR by the Vercel GitHub app), production deploy from `main`.
- `main` is protected and requires the CI checks. Dependabot updates npm and GitHub Actions weekly.

## Vercel project

The Vercel project `personal-portfolio` (Next.js preset) is linked to this repository through the Vercel GitHub App. Production branch is `main`; every other branch and PR gets a preview deployment.

## Opening PRs (Software Factory)

The GitHub connector's `create-pull-request` tool is an interactive form and cannot be submitted by an agent. Agents open PRs through the API instead:

1. A human approves the PR in Paperclip (`request_confirmation`).
2. The agent pushes `.factory/pr-request.json` (`base`, `title`, `body`) on the head branch.
3. `.github/workflows/open-pr.yml` runs `gh pr create` (idempotent), then dispatches `ci.yml`.
4. The agent lists PRs through the GitHub API, records the PR number and URL, and reports CI results.

Requires the repo setting Settings → Actions → General → "Allow GitHub Actions to create and approve pull requests". Copy `open-pr.yml` into any new project.

## Security

Security headers (CSP, HSTS, nosniff, Referrer-Policy, Permissions-Policy, `frame-ancestors 'none'`) are set in `next.config.ts`. Report vulnerabilities privately to the owner. Secret scanning is enabled on the repo.

## Domain teardown

Before deleting the Vercel project, remove DNS records pointing at it (prevents subdomain takeover).
