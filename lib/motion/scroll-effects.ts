import { fx } from "@/lib/flags";
import { MOTION_OK } from "./gsap";

export const WIDE = "(min-width: 768px)";
/** Content must never stay hidden longer than this after load (REQ-012). */
export const REVEAL_DEADLINE_MS = 1200;

/**
 * Starts Lenis smooth scrolling synced to GSAP ScrollTrigger, scroll reveals,
 * the pinned hero→about transition, the timeline reveal and parallax. Every
 * effect lives inside gsap.matchMedia so it is created only when motion is
 * allowed (and, for pin/parallax, at >= 768 px) and fully reverted on a
 * breakpoint or reduced-motion change. Only transform/opacity are animated.
 * Returns a disposer.
 */
export async function startScrollEffects(): Promise<() => void> {
  const [{ default: gsap }, { ScrollTrigger }] = await Promise.all([
    import("gsap"),
    import("gsap/ScrollTrigger"),
  ]);
  gsap.registerPlugin(ScrollTrigger);
  const html = document.documentElement;
  const mm = gsap.matchMedia();

  // ---- Motion allowed (any width): smooth scroll, reveals, timeline ----
  mm.add(MOTION_OK, () => {
    const cleanups: Array<() => void> = [];
    let revealTimer: ReturnType<typeof setTimeout> | undefined;

    if (fx.reveals) {
      html.classList.add("js-motion");
      cleanups.push(() => html.classList.remove("js-motion"));
      ScrollTrigger.batch("[data-reveal]", {
        start: "top 92%",
        once: true,
        onEnter: (els) =>
          gsap.to(els, {
            opacity: 1,
            y: 0,
            duration: 0.6,
            ease: "power2.out",
            stagger: 0.08,
            overwrite: true,
          }),
      });
      // Safety net: anything in the first viewport is visible by the deadline
      // even if ScrollTrigger is late (or throws).
      revealTimer = setTimeout(() => {
        document
          .querySelectorAll<HTMLElement>("[data-reveal]")
          .forEach((el) => {
            if (el.getBoundingClientRect().top < window.innerHeight) {
              gsap.set(el, { opacity: 1, y: 0 });
            }
          });
      }, REVEAL_DEADLINE_MS);
      cleanups.push(() => clearTimeout(revealTimer));
    }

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

    if (fx.smoothScroll) {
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
          l.scrollTo(target, {
            offset: -pad(),
            onComplete: () => {
              history.pushState(null, "", hash);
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
    if (fx.pin) {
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
