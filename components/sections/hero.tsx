import { ButtonLink } from "@/components/ui/button";

/** Hero shell (REQ-002 content/animation arrives in M1). Owns the page's only h1. */
export function Hero() {
  return (
    <section
      id="top"
      aria-labelledby="hero-heading"
      className="flex min-h-svh items-center px-(--spacing-gutter) py-(--spacing-section)"
    >
      <div className="mx-auto w-full max-w-(--container-page)">
        <h1
          id="hero-heading"
          className="font-display text-5xl font-semibold tracking-tight md:text-7xl"
        >
          AI Engineer &amp;{" "}
          <span className="text-gradient">Full-Stack Developer</span>
        </h1>
        <div className="mt-10 flex flex-wrap gap-4">
          <ButtonLink href="#projects">View projects</ButtonLink>
          <ButtonLink href="#demo" variant="secondary">
            Try my agent
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
