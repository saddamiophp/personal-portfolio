import { fx } from "@/lib/flags";
import { FINE_POINTER, MOTION_OK, WIDE } from "./media";

/**
 * Starts the GSAP-driven scroll layer: Lenis smooth scrolling synced to
 * ScrollTrigger, the timeline line, the pinned hero→about transition and
 * parallax. It is only loaded at >= 768 px (phones never download GSAP,
 * ScrollTrigger or Lenis, REQ-020); plain scroll reveals live in ./reveals
 * and need no library. Every effect lives inside gsap.matchMedia so it is
 * created only when motion is allowed and fully reverted on a breakpoint or
 * reduced-motion change. Only transform/opacity are animated.
 * Returns a disposer.
 */
export async function startScrollEffects(): Promise<() => void> {
  const [{ default: gsap }, { ScrollTrigger }] = await Promise.all([
    import("gsap"),
    import("gsap/ScrollTrigger"),
  ]);
  gsap.registerPlugin(ScrollTrigger);
  const mm = gsap.matchMedia();

  // ---- Motion allowed: smooth scroll, timeline ----
  mm.add(MOTION_OK, () => {
    const cleanups: Array<() => void> = [];

    if (fx.timeline) {
      document
        .querySelectorAll<HTMLElement>("[data-timeline]")
        .forEach((tl) => {
          const items = tl.querySelectorAll<HTMLElement>(
            "[data-timeline-item]",
          );
          items.forEach((item) =>
            gsap.from(item, {
              opacity: 0,
              y: 28,
              duration: 0.6,
              ease: "power2.out",
              scrollTrigger: { trigger: item, start: "top 88%", once: true },
            }),
          );
          const line = tl.querySelector<HTMLElement>("[data-timeline-line]");
          if (line) {
            gsap.fromTo(
              line,
              { scaleY: 0, transformOrigin: "top center" },
              {
                scaleY: 1,
                ease: "none",
                scrollTrigger: {
                  trigger: tl,
                  start: "top 70%",
                  end: "bottom 70%",
                  scrub: true,
                },
              },
            );
          }
        });
    }

    // Lenis only smooths wheel input; touch scrolling stays native, so phones
    // never download or run it (REQ-020).
    if (fx.smoothScroll && window.matchMedia(FINE_POINTER).matches) {
      let disposed = false;
      void import("lenis").then(({ default: Lenis }) => {
        if (disposed) return;
        const l = new Lenis({ lerp: 0.1, anchors: false });
        l.on("scroll", ScrollTrigger.update);
        const tick = (t: number) => l.raf(t * 1000);
        gsap.ticker.add(tick);
        gsap.ticker.lagSmoothing(0);
        cleanups.push(() => {
          gsap.ticker.remove(tick);
          gsap.ticker.lagSmoothing(500, 33);
          l.destroy();
        });
        const onClick = (e: MouseEvent) => {
          if (e.defaultPrevented || e.button !== 0) return;
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
          const a = (e.target as Element | null)?.closest?.("a[href^='#']");
          const hash = a?.getAttribute("href");
          if (!a || !hash || hash.length < 2) return;
          const target = document.getElementById(
            decodeURIComponent(hash.slice(1)),
          );
          if (!target) return;
          e.preventDefault();
          // Update the URL up front so it never depends on the animation
          // finishing (slow or throttled frame rates).
          history.pushState(null, "", hash);
          l.scrollTo(target, {
            offset: -pad(),
            onComplete: () => {
              if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
              target.focus({ preventScroll: true });
            },
          });
        };
        document.addEventListener("click", onClick);
        cleanups.push(() => document.removeEventListener("click", onClick));
        // Pin spacers are inserted after load: re-land on a deep link.
        if (location.hash.length > 1) {
          const t = document.getElementById(
            decodeURIComponent(location.hash.slice(1)),
          );
          if (t) {
            ScrollTrigger.refresh();
            l.scrollTo(t, { immediate: true, offset: -pad() });
          }
        }
      });
      cleanups.push(() => {
        disposed = true;
      });
    }

    return () => {
      cleanups.reverse().forEach((c) => c());
    };
  });

  // ---- Motion allowed and >= 768 px: pinned hero→about, parallax ----
  mm.add(`${MOTION_OK} and ${WIDE}`, () => {
    // The pin inserts a spacer above everything below the hero. The layer
    // loads after the intro, so if the visitor has already scrolled (deep link,
    // fast scroller) pinning now would shift the content under them: skip it.
    if (fx.pin && window.scrollY < 8) {
      const hero = document.getElementById("top");
      const content = hero?.querySelector<HTMLElement>("[data-hero-content]");
      if (hero && content) {
        gsap.to(content, {
          opacity: 0,
          y: -60,
          scale: 0.94,
          ease: "none",
          scrollTrigger: {
            trigger: hero,
            start: "top top",
            end: "+=60%",
            pin: true,
            scrub: true,
            anticipatePin: 1,
          },
        });
      }
    }
    const marked: HTMLElement[] = [];
    if (fx.parallax) {
      document
        .querySelectorAll<HTMLElement>("[data-parallax-speed]")
        .forEach((el) => {
          // Marker attribute exists only while parallax is active.
          el.setAttribute("data-parallax", "");
          marked.push(el);
          const speed = Number(el.dataset.parallaxSpeed) || 0.2;
          gsap.to(el, {
            yPercent: -speed * 100,
            ease: "none",
            scrollTrigger: {
              trigger: el.closest("section") ?? el,
              start: "top bottom",
              end: "bottom top",
              scrub: true,
            },
          });
        });
    }
    return () => marked.forEach((el) => el.removeAttribute("data-parallax"));
  });

  return () => mm.revert();
}

function pad() {
  return (
    parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0
  );
}
