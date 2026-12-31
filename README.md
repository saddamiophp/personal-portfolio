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

## Agent demo API (REQ-006, REQ-007, REQ-024, REQ-025, REQ-026)

`POST /api/demo/run` streams Server-Sent Events from the "Portfolio Concierge": a planner (structured routing) → one or two specialists (Projects, Skills/Experience) in parallel over the site's content JSON, no tools → a streaming writer. Model: `claude-haiku-5-5` through the Vercel AI SDK. `GET /api/demo/status` returns `{ mode: "live" | "replay", remainingForYou }` (never cached; any failure reports `replay`).

Events: `step`, `token`, `done {usage}`, and `fallback {reason, replayId}`. Any limit, missing key, Redis or provider failure ends in a `fallback` event, and the client plays `/replays/<replayId>.json`. Requests that are cross-origin or have an invalid body (empty, over 300 chars, bad JSON) get a JSON 4xx with a friendly `error.message` and never reach the limiter or the LLM.

### Limits

All in `content/demo.ts` (the monthly cap can also be overridden with `DEMO_MONTHLY_BUDGET_USD`):

| Limit                | Default            | On exceed                                            |
| -------------------- | ------------------ | ---------------------------------------------------- |
| Per IP               | 5 / 10 min         | `fallback` `rate_limited`                            |
| Per IP               | 20 / day           | `fallback` `rate_limited`                            |
| Global runs          | 200 / UTC day      | `fallback` `rate_limited`                            |
| Concurrent live runs | 5                  | `fallback` `rate_limited`                            |
| Monthly spend        | USD 20 (UTC month) | `fallback` `budget` until the next month             |
| Prompt               | 1-300 chars        | 400 with a friendly message                          |
| Output tokens        | 1,024 per run      | split: planner 128, specialists 192, writer the rest |
| Run time             | 30 s               | `fallback` `timeout`                                 |

Spend is **reserved atomically** (Lua check-and-add in Redis) at the worst-case run cost before any model call, then reconciled to actual token usage in a `finally` block that also runs on abort, timeout and error; a cut-off run keeps its full reservation. Prices used for the counter are `pricing` in `content/demo.ts`; update them if Anthropic's prices change. As the real backstop, use a dedicated Anthropic workspace/key with a hard monthly spend limit (SEC-001).

### Environment

| Variable                                             | Purpose                                                                         |
| ---------------------------------------------------- | ------------------------------------------------------------------------------- |
| `DEMO_MODE`                                          | `live` enables the LLM. Default `replay` (safe: set `live` only in Production). |
| `ANTHROPIC_API_KEY`                                  | Server-only. Missing → replay.                                                  |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Rate limits and counters. Missing or failing → replay (fails closed).           |
| `DEMO_HASH_SECRET`                                   | Random string (16+ chars) keying the IP hash. Set it per environment.           |
| `DEMO_MONTHLY_BUDGET_USD`                            | Optional cap override (default 20).                                             |

Use a separate Upstash database and a separate low-limit Anthropic key for Preview and Development (SEC-002). Run with no keys at all to develop against replays.

### Data held in Redis

Only `rl:10m:<hmac(ip)>` and `rl:1d:<hmac(ip)>` (TTL = window, at most 24 h) and aggregate counters `demo:spend:<YYYY-MM>` (micro-USD), `demo:day:<YYYY-MM-DD>`, `demo:live`. The client IP comes from `x-vercel-forwarded-for` / `x-real-ip` only (never the client-supplied `x-forwarded-for`), IPv6 is reduced to its /64, and the key is an HMAC, so raw IPs are never stored. Prompt text is never stored or logged.

### Rotating the Anthropic key

1. Create a new key in the Anthropic console (dedicated workspace with a monthly limit).
2. Vercel → Project → Settings → Environment Variables: replace `ANTHROPIC_API_KEY` for Production (and separately for Preview).
3. Redeploy (env changes apply to new deployments only), then check `GET /api/demo/status` returns `mode: "live"`.
4. Revoke the old key in the console. If a key leaked, revoke first: the demo degrades to replays in the meantime. Rotate the Upstash token and `DEMO_HASH_SECRET` the same way (changing the hash secret resets everyone's limits once).

### Replays

`public/replays/s1..sN.json` (one per suggested prompt; replay id `sN` = prompt N in `content/demo.ts`) are committed. Re-record after changing content or prompts:

```bash
ANTHROPIC_API_KEY=... pnpm demo:record     # live recording through the real agents
pnpm demo:record --offline                 # no key: composes answers from content/*.ts
```

Each file records `source: "live" | "offline"` so the UI can label it. Answers cite projects as `[project:<id>]`; unit tests assert replays cite only projects in `content/projects.ts`, and the live writer's stream drops unknown ids.

## Motion feature flags (REQ-012, REQ-013, REQ-014, REQ-030)

Each advanced effect has a build-time flag (`NEXT_PUBLIC_FX_<NAME>=1|0`, defaults in `lib/flags.ts`). An effect that breaks a quality gate is switched off here and listed on the delivery task with its new milestone. Reduced motion always disables Lenis, pinning, parallax, cursor and 3D regardless of flags.

| Flag         | Env var                        | Effect                                                                   |
| ------------ | ------------------------------ | ------------------------------------------------------------------------ |
| smoothScroll | `NEXT_PUBLIC_FX_SMOOTH_SCROLL` | Lenis synced to ScrollTrigger                                            |
| reveals      | `NEXT_PUBLIC_FX_REVEALS`       | `[data-reveal]` scroll reveals                                           |
| pin          | `NEXT_PUBLIC_FX_PIN`           | pinned hero to about transition (>= 768 px)                              |
| parallax     | `NEXT_PUBLIC_FX_PARALLAX`      | `[data-parallax-speed]` layers (>= 768 px)                               |
| timeline     | `NEXT_PUBLIC_FX_TIMELINE`      | `[data-timeline]` / `[data-timeline-item]` / `[data-timeline-line]`      |
| magnetic     | `NEXT_PUBLIC_FX_MAGNETIC`      | magnetic buttons (`<Magnetic>`)                                          |
| cursor       | `NEXT_PUBLIC_FX_CURSOR`        | dot + ring cursor (fine pointer only); add `data-cursor="card"` to cards |
| hero3d       | `NEXT_PUBLIC_FX_HERO_3D`       | lazy R3F neural mesh, static SVG fallback                                |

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

Motion (`lib/motion`): the hero intro (`hero-intro.ts`, Web Animations API) and scroll reveals (`reveals.ts`, IntersectionObserver + CSS) use no library, so phones never download GSAP, ScrollTrigger or Lenis; that layer (`scroll-effects.ts`: smooth scroll, pin, parallax, timeline) loads only at >= 768 px, after the hero intro and an idle moment. `html[data-hydrated]` is set once React has hydrated (e2e tests wait for it). GSAP is registered once via `registerGsap()`; `withMotion()` wraps `gsap.matchMedia` and only runs when `prefers-reduced-motion: no-preference`. Content is visible by default: only `html.js-motion` (added by `withMotion`) hides `[data-reveal]` elements for animation, so no-JS and reduced-motion users see everything. Hooks: `useReducedMotion`, `useIsFinePointer`. Motion (Framer) is configured with `MotionConfig reducedMotion="user"`. Focus styles: global `:focus-visible` ring.

Icons: `public/monogram.svg` (source), `favicon.ico`, `apple-touch-icon.png`, `app/icon.svg`; regenerate with `node scripts/generate-icons.mjs`.
