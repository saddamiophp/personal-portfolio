"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ButtonLink } from "@/components/ui/button";
import { track } from "@/lib/analytics";
import { NAV_ITEMS } from "@/lib/site";
import { MobileMenu } from "./mobile-menu";

/** Smooth-scroll to a section and move focus to its heading (REQ-011). */
export function goToSection(id: string) {
  const section = document.getElementById(id);
  if (!section) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  section.scrollIntoView({
    behavior: reduce ? "auto" : "smooth",
    block: "start",
  });
  const heading = section.querySelector<HTMLElement>("h1, h2");
  if (heading) {
    heading.setAttribute("tabindex", "-1");
    heading.focus({ preventScroll: true });
  }
  history.replaceState(null, "", `#${id}`);
}

export function Header({
  monogram,
  resumeUrl,
  hiddenIds = [],
}: {
  monogram: string;
  resumeUrl?: string;
  /** Section ids with no rendered section (e.g. testimonials below the approval threshold). */
  hiddenIds?: readonly string[];
}) {
  const navItems = NAV_ITEMS.filter((n) => !hiddenIds.includes(n.id));
  const [active, setActive] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const sections = navItems
      .map((n) => document.getElementById(n.id))
      .filter((el): el is HTMLElement => !!el);
    if (!sections.length) return;
    const update = () => {
      // The active section is the last one whose top has passed the reading line.
      const line = window.innerHeight * 0.35;
      let current: string | null = null;
      for (const s of sections) {
        if (s.getBoundingClientRect().top <= line) current = s.id;
      }
      setActive(current);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  const onNav = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      goToSection(id);
    },
    [],
  );

  const closeMenu = useCallback((restore: boolean) => {
    setOpen(false);
    if (restore) toggleRef.current?.focus();
  }, []);

  return (
    <header className="glass sticky top-0 z-40 border-x-0 border-t-0">
      <div className="mx-auto flex h-16 w-full max-w-(--container-page) items-center justify-between gap-4 px-(--spacing-gutter)">
        <a
          href="#top"
          aria-label="Home"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
            e.preventDefault();
            window.scrollTo({ top: 0 });
            history.replaceState(null, "", window.location.pathname);
          }}
          className="font-display text-ink flex size-11 items-center justify-center rounded-full border border-white/15 text-lg font-semibold"
        >
          {monogram}
        </a>

        <nav aria-label="Primary" className="hidden md:block">
          <ul className="flex items-center gap-1">
            {navItems.map((n) => (
              <li key={n.id}>
                <a
                  href={`#${n.id}`}
                  onClick={(e) => onNav(e, n.id)}
                  aria-current={active === n.id ? "true" : undefined}
                  className="text-muted hover:text-ink aria-[current=true]:text-ink aria-[current=true]:decoration-violet inline-flex min-h-11 items-center px-3 text-sm aria-[current=true]:underline aria-[current=true]:decoration-2 aria-[current=true]:underline-offset-8"
                >
                  {n.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          {resumeUrl ? (
            <ButtonLink
              href={resumeUrl}
              download
              variant="secondary"
              onClick={() => track("resume-download")}
              data-testid="resume-button"
              className="hidden !px-4 text-sm sm:inline-flex"
            >
              Résumé
            </ButtonLink>
          ) : null}
          <button
            ref={toggleRef}
            type="button"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((v) => !v)}
            className="glass inline-flex size-11 items-center justify-center rounded-full md:hidden"
          >
            <span aria-hidden="true" className="text-xl leading-none">
              {open ? "✕" : "☰"}
            </span>
          </button>
        </div>
      </div>
      <MobileMenu
        open={open}
        onClose={closeMenu}
        items={navItems}
        active={active}
        resumeUrl={resumeUrl}
        onNavigate={(id) => {
          setOpen(false);
          // Wait for the menu to unmount before scrolling/focusing.
          requestAnimationFrame(() => goToSection(id));
        }}
      />
    </header>
  );
}
