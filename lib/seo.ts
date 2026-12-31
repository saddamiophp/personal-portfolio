import { TODO_MARKER } from "./content-check";
import type { Profile, SocialLink } from "./content-schemas";

const isReal = (v: string | undefined): v is string =>
  !!v && !v.includes(TODO_MARKER);

/** JSON-LD Person (REQ-018). Placeholder values are omitted, never emitted. */
export function buildPersonJsonLd(
  profile: Profile,
  social: SocialLink[],
  siteUrl: string,
) {
  const sameAs = social
    .filter((s) => s.kind !== "email" && isReal(s.url))
    .map((s) => s.url);
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name: isReal(profile.name) ? profile.name : "Portfolio owner",
    jobTitle: profile.headline,
    url: siteUrl,
    ...(isReal(profile.valueProp) ? { description: profile.valueProp } : {}),
    sameAs,
  };
}

/** Escape "<" so JSON can never close the surrounding script tag. */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
