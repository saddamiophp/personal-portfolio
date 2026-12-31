"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { track } from "@/lib/analytics";
import {
  copyAnnouncement,
  copyEmail,
  decodeEmail,
  type CopyStatus,
} from "@/lib/email";

const noopSubscribe = () => () => {};

/** mailto link + copy button. The address arrives obfuscated and is decoded client-side only. */
export function EmailActions({ encoded }: { encoded: string }) {
  // "" on the server and during hydration, the real address afterwards.
  const email = useSyncExternalStore(
    noopSubscribe,
    () => decodeEmail(encoded),
    () => "",
  );
  const [status, setStatus] = useState<CopyStatus>("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    setStatus(
      await copyEmail(
        email,
        (t) => navigator.clipboard.writeText(t),
        () => track("email_copy"),
      ),
    );
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus("idle"), 2500);
  }

  if (!email) {
    return (
      <p className="text-muted">
        <noscript>Enable JavaScript to reveal the email address, or </noscript>
        Use the LinkedIn link below to reach out.
      </p>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <ButtonLink href={`mailto:${email}`} data-testid="email-link">
        {email}
      </ButtonLink>
      <Button variant="secondary" onClick={copy} data-testid="copy-email">
        {status === "copied" ? "Copied ✓" : "Copy email"}
      </Button>
      <span role="status" aria-live="polite" className="sr-only">
        {copyAnnouncement(status)}
      </span>
      {status === "failed" ? (
        <span aria-hidden="true" className="text-warm text-sm">
          Copy failed
        </span>
      ) : null}
    </div>
  );
}
