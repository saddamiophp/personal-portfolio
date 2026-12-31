import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false },
};

export default function NotFound() {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="flex flex-1 items-center px-(--spacing-gutter) py-(--spacing-section)"
    >
      <div className="mx-auto w-full max-w-(--container-page)">
        <p className="text-violet-text mb-3 font-mono text-sm tracking-widest uppercase">
          Error 404
        </p>
        <h1 className="font-display text-5xl font-semibold tracking-tight md:text-7xl">
          This page <span className="text-gradient">doesn&apos;t exist</span>
        </h1>
        <p className="text-muted mt-6 max-w-xl text-lg">
          The link may be broken or the page may have moved.
        </p>
        <div className="mt-10">
          <ButtonLink href="/">Back to home</ButtonLink>
        </div>
      </div>
    </main>
  );
}
