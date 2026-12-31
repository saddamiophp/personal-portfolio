import { createHmac } from "node:crypto";
import { isIPv6 } from "node:net";

/** Expand an IPv6 address to its first 4 hextets (the /64 a single client controls). */
export function normalizeIp(raw: string): string {
  const ip = raw.trim().replace(/^\[|\]$/g, "");
  if (isIPv6(ip)) {
    const [head, tail = ""] = ip.split("::");
    const h = head ? head.split(":") : [];
    const t = tail ? tail.split(":") : [];
    const full = ip.includes("::")
      ? [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill("0"), ...t]
      : h;
    return (
      "v6:" +
      full
        .slice(0, 4)
        .map((x) => x.toLowerCase().replace(/^0+(?=.)/, ""))
        .join(":")
    );
  }
  return ip.replace(/^::ffff:/i, "");
}

/**
 * Client IP from platform-set headers only. Vercel overwrites x-real-ip and
 * x-vercel-forwarded-for, so a client cannot spoof them; the left-most
 * x-forwarded-for value is client-controlled and is deliberately ignored.
 */
export function clientIp(headers: Headers): string {
  const v =
    headers.get("x-vercel-forwarded-for") ??
    headers.get("x-real-ip") ??
    "unknown";
  return normalizeIp(v.split(",")[0]);
}

/** Keyed hash so raw IPs never reach Redis. */
export function hashIp(ip: string, secret: string): string {
  return createHmac("sha256", secret).update(ip).digest("hex").slice(0, 32);
}
