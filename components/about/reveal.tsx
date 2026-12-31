"use client";

import { motion } from "motion/react";
import { useReducedMotion } from "@/lib/motion";

/**
 * Progressive scroll reveal for a timeline `<li>`. Server HTML and
 * reduced-motion render plain, fully visible content; the hidden initial state
 * only applies after hydration when motion is allowed.
 */
export function Reveal({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotion();
  if (reduced) return <li className={className}>{children}</li>;
  return (
    <motion.li
      className={className}
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
    >
      {children}
    </motion.li>
  );
}
