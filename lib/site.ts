/**
 * Single site-URL setting (REQ-018). Set NEXT_PUBLIC_SITE_URL to switch to the
 * custom domain; falls back to the Vercel production hostname, then localhost.
 */
export function resolveSiteUrl(
  env: Record<string, string | undefined> = process.env,
): string {
  const raw =
    env.NEXT_PUBLIC_SITE_URL ||
    (env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "") ||
    "http://localhost:3000";
  const withScheme = /^https?:\/\//.test(raw) ? raw : `https://${raw}`;
  return withScheme.replace(/\/+$/, "");
}

export const SITE_URL = resolveSiteUrl();

/** Section links shown in the header, in page order (REQ-001, REQ-011). */
export const NAV_ITEMS = [
  { id: "about", label: "About" },
  { id: "skills", label: "Skills" },
  { id: "projects", label: "Projects" },
  { id: "demo", label: "Demo" },
  { id: "testimonials", label: "Testimonials" },
  { id: "contact", label: "Contact" },
] as const;

export type NavId = (typeof NAV_ITEMS)[number]["id"];
