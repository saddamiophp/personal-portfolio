/**
 * Light obfuscation so the address is not a plain-text string in the raw HTML
 * (REQ-009 / REQ-025). Server encodes; the client decodes after hydration.
 * This defeats naive scrapers only, which is the intent.
 */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isEmail(value: string) {
  return EMAIL_RE.test(value);
}

export function encodeEmail(email: string) {
  return btoa([...email].reverse().join(""));
}

export function decodeEmail(encoded: string) {
  try {
    return [...atob(encoded)].reverse().join("");
  } catch {
    return "";
  }
}

export type CopyStatus = "idle" | "copied" | "failed";

/** Copy via the given clipboard writer; `onCopied` fires (analytics) only on success. */
export async function copyEmail(
  email: string,
  writeText: (text: string) => Promise<void>,
  onCopied: () => void,
): Promise<CopyStatus> {
  try {
    await writeText(email);
  } catch {
    return "failed";
  }
  onCopied();
  return "copied";
}

/** Text for the aria-live region. */
export function copyAnnouncement(status: CopyStatus) {
  if (status === "copied") return "Email address copied to clipboard";
  if (status === "failed") return "Copy failed. Use the email link instead.";
  return "";
}
