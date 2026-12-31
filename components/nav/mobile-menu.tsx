"use client";

import { useEffect, useRef } from "react";
import { track } from "@/lib/analytics";

type Item = { readonly id: string; readonly label: string };

const FOCUSABLE =
  'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Full-screen menu: traps focus, closes on Esc, locks scroll (REQ-011). */
export function MobileMenu({
  open,
  onClose,
  items,
  active,
  resumeUrl,
  onNavigate,
}: {
  open: boolean;
  /** restore=true returns focus to the toggle button. */
  onClose: (restore: boolean) => void;
  items: readonly Item[];
  active: string | null;
  resumeUrl?: string;
  onNavigate: (id: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const root = ref.current;
    if (!root) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusables = () =>
      Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE));
    focusables()[0]?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose(true);
        return;
      }
      if (e.key !== "Tab") return;
      // The toggle sits outside the panel but stays in the ring so the menu can be closed.
      const toggle = document.querySelector<HTMLElement>(
        '[aria-controls="mobile-menu"]',
      );
      const ring = toggle ? [toggle, ...focusables()] : focusables();
      const first = ring[0];
      const last = ring[ring.length - 1];
      const cur = document.activeElement as HTMLElement | null;
      if (e.shiftKey && cur === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && cur === last) {
        e.preventDefault();
        first.focus();
      } else if (!cur || !ring.includes(cur)) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      ref={ref}
      id="mobile-menu"
      role="dialog"
      aria-modal="true"
      aria-label="Site menu"
      className="bg-base fixed inset-x-0 top-16 bottom-0 z-40 overflow-y-auto px-(--spacing-gutter) py-8 md:hidden"
    >
      <ul className="flex flex-col gap-2">
        {items.map((n) => (
          <li key={n.id}>
            <a
              href={`#${n.id}`}
              aria-current={active === n.id ? "true" : undefined}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(n.id);
              }}
              className="font-display text-ink aria-[current=true]:text-violet-text flex min-h-14 items-center text-3xl font-semibold"
            >
              {n.label}
            </a>
          </li>
        ))}
        {resumeUrl ? (
          <li className="mt-4">
            <a
              href={resumeUrl}
              download
              onClick={() => track("resume-download")}
              className="glass text-ink inline-flex min-h-11 items-center rounded-full px-6"
            >
              Download résumé
            </a>
          </li>
        ) : null}
      </ul>
    </div>
  );
}
