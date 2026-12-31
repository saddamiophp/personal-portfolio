import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from "react";

const base =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-6 py-2.5 font-medium transition-transform duration-200 motion-safe:hover:-translate-y-0.5";

export const buttonStyles = {
  primary: `${base} bg-[image:var(--gradient-accent)] text-base`,
  secondary: `${base} glass text-ink hover:bg-surface-2`,
} as const;

type Variant = keyof typeof buttonStyles;

export function ButtonLink({
  variant = "primary",
  className = "",
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & { variant?: Variant }) {
  return <a className={`${buttonStyles[variant]} ${className}`} {...props} />;
}

export function Button({
  variant = "primary",
  className = "",
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type={type}
      className={`${buttonStyles[variant]} ${className}`}
      {...props}
    />
  );
}
