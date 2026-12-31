"use client";

import { fx } from "@/lib/flags";
import { useIsFinePointer, useReducedMotion } from "@/lib/motion/hooks";

/**
 * Magnetic hover for buttons: the child drifts toward the pointer with an
 * overshooting ease. Pointer-only; inert under reduced motion, on touch, or
 * with the flag off. Transform-only and dependency-free so it adds ~0 KB to
 * the first-load budget (REQ-020).
 */
export function Magnetic({
  children,
  strength = 0.3,
}: {
  children: React.ReactNode;
  strength?: number;
}) {
  const fine = useIsFinePointer();
  const reduced = useReducedMotion();
  if (!fx.magnetic || !fine || reduced) return <>{children}</>;
  return (
    <span
      className="inline-flex transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] will-change-transform"
      onPointerMove={(e) => {
        const el = e.currentTarget;
        const r = el.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) * strength;
        const dy = (e.clientY - (r.top + r.height / 2)) * strength;
        el.style.transform = `translate3d(${dx}px,${dy}px,0)`;
      }}
      onPointerLeave={(e) => {
        e.currentTarget.style.transform = "";
      }}
    >
      {children}
    </span>
  );
}
