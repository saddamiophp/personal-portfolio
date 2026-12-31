# personal-portfolio

Personal portfolio (AI Engineer & Full-Stack Developer). Next.js (App Router) + React 19 + TypeScript strict + Tailwind CSS v4, hosted on Vercel.

## Getting started

```bash
pnpm install
pnpm dev            # http://localhost:3000
```

Requires Node >= 20.19 and pnpm 9 (`packageManager` is pinned).

## Scripts

| Script               | Purpose                                                                                                              |
| -------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `pnpm lint`          | ESLint                                                                                                               |
| `pnpm typecheck`     | `tsc --noEmit`                                                                                                       |
| `pnpm format:check`  | Prettier check                                                                                                       |
| `pnpm content:check` | Validates all content with Zod (names file + field on error); fails on `[[TODO-OWNER]]` when `VERCEL_ENV=production` |
| `pnpm content:fetch` | Refreshes `content/projects.seed.json` from public GitHub repos (`[user]` arg, optional `GITHUB_TOKEN`)              |
| `pnpm test`          | Vitest unit tests (`tests/unit`)                                                                                     |
| `pnpm build`         | Production build                                                                                                     |
| `pnpm test:e2e`      | Playwright + axe on Chromium/Firefox/WebKit (`tests/e2e`)                                                            |
| `pnpm lhci`          | Lighthouse CI (`BASE_URL`/`--collect.url`), REQ-020 budgets                                                          |

## Layout

`app/` routes · `components/{layout,sections,ui,three,demo}/` · `lib/` (incl. `env.ts`, Zod-validated server-only env) · `content/` typed content · `public/` · `scripts/` · `tests/`.

## Environment variables

Copy nothing secret into the repo. Variables are validated in `lib/env.ts` (server only). See that file for the list; set them in Vercel per environment. Use separate, low-limit credentials for Preview and Development (SEC-002).

## CI/CD

- `.github/workflows/ci.yml`: install (frozen lockfile) → lint → format → typecheck → content check → Vitest → build → `pnpm audit --audit-level=high`; Playwright e2e + axe on 3 browsers; Lighthouse CI against the Vercel preview URL on PRs.
- Vercel: preview deploy per PR (URL commented on the PR by the Vercel GitHub app), production deploy from `main`.
- `main` is protected and requires the CI checks. Dependabot updates npm and GitHub Actions weekly.

## Opening PRs (Software Factory)

The GitHub connector's `create-pull-request` tool is an interactive form and cannot be submitted by an agent. Agents open PRs through the API instead:

1. A human approves the PR in Paperclip (`request_confirmation`).
2. The agent pushes `.factory/pr-request.json` (`base`, `title`, `body`) on the head branch.
3. `.github/workflows/open-pr.yml` runs `gh pr create` (idempotent), then dispatches `ci.yml`.
4. The agent lists PRs through the GitHub API, records the PR number and URL, and reports CI results.

Requires the repo setting Settings → Actions → General → "Allow GitHub Actions to create and approve pull requests". Copy `open-pr.yml` into any new project.

## Editing content

All copy lives in typed files in `content/` (`profile`, `experience`, `skills`, `projects`, `testimonials`, `social`, `demo`). Schemas are in `lib/content-schemas.ts` (SRD 5.4); `lib/content.ts` validates everything at build time (`pnpm build` runs `pnpm content:check` first). An invalid field fails the build with a message like `content/skills.ts: field "0.skills.0.level": Too big…`.

- **Placeholders:** anything not yet sourced is `[[TODO-OWNER]]`. It is allowed locally and in previews, but a production build (`VERCEL_ENV=production`) fails while any marker remains. Find them with `pnpm content:check` or by searching the repo.
- **Projects:** 6-9 cards in `content/projects.ts`. `pnpm content:fetch` refreshes `content/projects.seed.json` (public non-fork repos of `saddamiophp`) as a reference to copy from; the seed is not rendered directly.
- **Testimonials:** add an entry only with the recommender's consent and set `approved: true`. Fewer than 2 approved keeps the section hidden.
- **Photo:** put the image in `public/` (e.g. `public/photo.jpg`) and set `photo: "/photo.jpg"` in `content/profile.ts`. Without a photo the monogram is shown.
- **Résumé:** replace/add `public/resume.pdf` and set `resumeUrl: "/resume.pdf"`. Without it the résumé button is hidden.
- Then open a PR; the preview deployment is where the owner reviews copy.

## Security

Security headers (CSP, HSTS, nosniff, Referrer-Policy, Permissions-Policy, `frame-ancestors 'none'`) are set in `next.config.ts`. Report vulnerabilities privately to the owner. Secret scanning is enabled on the repo.

## Domain teardown

Before deleting the Vercel project, remove DNS records pointing at it (prevents subdomain takeover).

## Design system (REQ-015)

All tokens live in **one file: `app/theme.css`** (Tailwind v4 `@theme`). Hex colours are allowed only there; `pnpm check:colors` (run in CI) fails on hex literals in `app/`, `components/` and `lib/` (escape hatch: `// allow-hex` on the line, used only for `viewport.themeColor`).

| Token (`--color-*`) | Value     | Use                                                        |
| ------------------- | --------- | ---------------------------------------------------------- |
| `base`              | `#07070b` | page background                                            |
| `surface`           | `#0e0e15` | raised surface                                             |
| `surface-2`         | `#15151f` | cards, tiles                                               |
| `ink`               | `#ededf2` | body text                                                  |
| `muted`             | `#9a9ab0` | secondary text                                             |
| `violet`            | `#7c5cff` | accent gradient start (decorative / fills, not small text) |
| `violet-text`       | `#a38fff` | AA-safe violet for text                                    |
| `cyan`              | `#22d3ee` | accent gradient end, focus ring                            |
| `warm`              | `#f5b14c` | highlight                                                  |

Accent gradient: `--gradient-accent` (violet → cyan); `text-gradient` utility. Surfaces: `glass`, `noise`. Radius: `--radius-sm|md|lg|xl`. Spacing: `--spacing-section`, `--spacing-gutter`, `--container-page`. Fonts (self-hosted via `next/font`, variable, latin, `swap`): display Space Grotesk (`font-display`), text Inter (`font-sans`), mono JetBrains Mono (`font-mono`).

### Contrast (WCAG AA, asserted in `tests/unit/design-tokens.test.ts`)

| Foreground  | on base | on surface | on surface-2 |
| ----------- | ------- | ---------- | ------------ |
| ink         | 17.23   | 16.48      | 15.53        |
| muted       | 7.30    | 6.98       | 6.58         |
| violet-text | 7.59    | 7.25       | 6.84         |
| cyan        | 11.13   | 10.64      | 10.03        |
| warm        | 10.80   | 10.32      | 9.73         |

`violet` (`#7c5cff`) is 4.63 / 4.42 / 4.17 on those surfaces, so it is used for fills and large decoration only; text uses `violet-text`. The primary button uses `base` text on the gradient (4.63 on violet, 11.13 on cyan).

### Page shell and motion

`/` is static and renders sections in order: Hero (`#top`, the only h1), About, Skills, Projects, Demo, Testimonials, Contact (`#about` … `#contact`), Footer. Each section has one h2 (`components/ui/section.tsx`). Primitives: `SectionHeading`, `BentoGrid`/`BentoTile`, `Button`/`ButtonLink`.

Motion (`lib/motion`): GSAP is registered once via `registerGsap()`; `withMotion()` wraps `gsap.matchMedia` and only runs when `prefers-reduced-motion: no-preference`. Content is visible by default: only `html.js-motion` (added by `withMotion`) hides `[data-reveal]` elements for animation, so no-JS and reduced-motion users see everything. Hooks: `useReducedMotion`, `useIsFinePointer`. Motion (Framer) is configured with `MotionConfig reducedMotion="user"`. Focus styles: global `:focus-visible` ring.

Icons: `public/monogram.svg` (source), `favicon.ico`, `apple-touch-icon.png`, `app/icon.svg`; regenerate with `node scripts/generate-icons.mjs`.
