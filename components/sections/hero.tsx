import { Hero3D } from "@/components/hero/hero-3d";
import { Magnetic } from "@/components/fx/magnetic";
import { HeroMotion } from "@/components/hero/hero-motion";
import { TryAgentLink } from "@/components/hero/try-agent-link";
import { ButtonLink } from "@/components/ui/button";
import { profile } from "@/content/profile";

/**
 * Cinematic hero (REQ-002). Server-rendered: name (the page's only h1),
 * headline, value proposition and CTAs are all in the initial HTML, so the
 * LCP element is plain text and everything is readable without JS.
 */
export function Hero() {
  return (
    <section
      id="top"
      aria-labelledby="hero-heading"
      className="relative isolate flex min-h-svh items-center overflow-hidden px-(--spacing-gutter) py-24"
    >
      <HeroMotion>
        <div data-parallax-speed="0.15" className="absolute inset-0 -z-10">
          <div
            aria-hidden="true"
            data-hero-bg
            className="pointer-events-none absolute inset-0"
          >
            <div
              data-hero-layer
              className="absolute -top-1/4 -left-1/4 h-[70%] w-[70%] rounded-full opacity-40"
              style={{
                background:
                  "radial-gradient(closest-side, var(--color-violet), transparent)",
              }}
            />
            <div
              data-hero-layer
              className="absolute -right-1/4 bottom-[-20%] h-[65%] w-[65%] rounded-full opacity-30"
              style={{
                background:
                  "radial-gradient(closest-side, var(--color-cyan), transparent)",
              }}
            />
            <div
              data-hero-layer
              className="absolute top-1/3 left-1/3 h-[40%] w-[40%] rounded-full opacity-20"
              style={{
                background:
                  "radial-gradient(closest-side, var(--color-warm), transparent)",
              }}
            />
            <div className="noise-layer absolute inset-0" />
          </div>
        </div>
        <Hero3D />
        <div
          data-hero-content
          className="mx-auto w-full max-w-(--container-page)"
        >
          <h1
            id="hero-heading"
            className="font-display text-muted text-2xl font-medium tracking-tight md:text-3xl"
          >
            {profile.name}
          </h1>
          <p
            data-hero-headline
            role="group"
            className="font-display mt-4 text-5xl leading-[1.05] font-semibold tracking-tight text-balance md:text-7xl lg:text-8xl"
          >
            AI Engineer &amp; Full-Stack Developer
          </p>
          <p
            data-hero-fade
            className="text-muted mt-6 max-w-2xl text-lg text-pretty md:text-xl"
          >
            {profile.valueProp}
          </p>
          <div data-hero-fade className="mt-10 flex flex-wrap gap-4">
            <Magnetic>
              <ButtonLink href="#projects">View projects</ButtonLink>
            </Magnetic>
            <Magnetic>
              <TryAgentLink />
            </Magnetic>
          </div>
        </div>
      </HeroMotion>
    </section>
  );
}
