"use client";

import { ButtonLink } from "@/components/ui/button";
import { track } from "@/lib/analytics";

/** Renders nothing when `href` is empty/undefined. Reused by the nav. */
export function ResumeButton({
  href,
  variant = "secondary",
  className,
}: {
  href?: string;
  variant?: "primary" | "secondary";
  className?: string;
}) {
  if (!href) return null;
  return (
    <ButtonLink
      href={href}
      variant={variant}
      className={className}
      download
      onClick={() => track("resume-download")}
    >
      Download resume
    </ButtonLink>
  );
}
