"use client";

import { useEffect, useRef } from "react";
import { fx } from "@/lib/flags";
import { useIsFinePointer, useReducedMotion } from "@/lib/motion/hooks";
import { canMountCursor } from "@/lib/motion/eligibility";

export type CursorState = "default" | "link" | "card" | "text";

export function cursorStateFor(el: Element | null): CursorState {
  if (!el) return "default";
  if (el.closest("input, textarea, select, [contenteditable='true']"))
    return "text";
  if (el.closest("[data-cursor='card']")) return "card";
  if (el.closest("a, button, summary, [role='button'], [data-cursor]"))
    return "link";
  return "default";
}

/**
 * Dot + trailing ring (REQ-013). Mounted only for fine pointers with motion
 * allowed, so touch devices and reduced-motion users never get the element.
 * Over text fields the custom cursor hides and the native caret/I-beam stays.
 */
export function CustomCursor() {
  const fine = useIsFinePointer();
  const reduced = useReducedMotion();
  if (!fx.cursor || !canMountCursor(fine, reduced)) return null;
  return <CursorInner />;
}

function CursorInner() {
  const root = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const html = document.documentElement;
    html.classList.add("fx-cursor");
    let x = -100,
      y = -100,
      rx = x,
      ry = y,
      raf = 0;
    const draw = () => {
      rx += (x - rx) * 0.18;
      ry += (y - ry) * 0.18;
      if (dot.current)
        dot.current.style.transform = `translate3d(${x}px,${y}px,0)`;
      if (ring.current)
        ring.current.style.transform = `translate3d(${rx}px,${ry}px,0)`;
      raf =
        Math.abs(x - rx) + Math.abs(y - ry) > 0.1
          ? requestAnimationFrame(draw)
          : 0;
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(draw);
    };
    const set = (s: CursorState) => root.current?.setAttribute("data-state", s);
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      x = e.clientX;
      y = e.clientY;
      set(cursorStateFor(e.target as Element));
      kick();
    };
    const onLeave = () => root.current?.setAttribute("data-visible", "false");
    const onEnter = () => root.current?.setAttribute("data-visible", "true");
    document.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    document.documentElement.addEventListener("pointerenter", onEnter);
    return () => {
      html.classList.remove("fx-cursor");
      cancelAnimationFrame(raf);
      document.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      document.documentElement.removeEventListener("pointerenter", onEnter);
    };
  }, []);

  return (
    <div
      ref={root}
      data-testid="custom-cursor"
      data-state="default"
      data-visible="true"
      aria-hidden="true"
      className="cursor-root pointer-events-none fixed top-0 left-0 z-[60]"
    >
      <div ref={ring} className="fixed top-0 left-0">
        <div className="cursor-ring border-ink/70 -mt-4 -ml-4 h-8 w-8 rounded-full border" />
      </div>
      <div ref={dot} className="fixed top-0 left-0">
        <div className="cursor-dot bg-ink -mt-[3px] -ml-[3px] h-1.5 w-1.5 rounded-full" />
      </div>
    </div>
  );
}
