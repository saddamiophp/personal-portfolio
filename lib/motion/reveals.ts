import { MOTION_OK } from "./media";

/** Content must never stay hidden longer than this after load (REQ-012). */
export const REVEAL_DEADLINE_MS = 1200;

const SELECTOR = "[data-reveal]";

/**
 * Scroll reveals with IntersectionObserver + CSS transitions (no animation
 * library), so they work on phones without downloading GSAP (REQ-012, REQ-020).
 * Only opacity/transform change (see `html.js-motion [data-reveal]` in
 * globals.css). Elements already in view are revealed in the same task that
 * hides the rest, so there is no flash. Under prefers-reduced-motion nothing is
 * hidden at all. Returns a disposer.
 */
export function startReveals(): () => void {
  const html = document.documentElement;
  const mq = window.matchMedia(MOTION_OK);
  let stop: (() => void) | undefined;

  const begin = () => {
    const els = Array.from(document.querySelectorAll<HTMLElement>(SELECTOR));
    const vh = window.innerHeight;
    // Reveal what is already on screen immediately and without a transition.
    for (const el of els) {
      if (el.getBoundingClientRect().top < vh) {
        el.setAttribute("data-revealed", "instant");
      }
    }
    html.classList.add("js-motion");
    // Hide first, enable transitions after: otherwise content that is already
    // visible would fade *out* when the class lands. The forced style flush
    // makes the hidden state apply before the transition rules exist.
    void html.offsetHeight;
    html.classList.add("js-motion-ready");

    let batch = 0;
    let batchTimer: number | undefined;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const el = e.target as HTMLElement;
          el.style.transitionDelay = `${Math.min(batch, 5) * 80}ms`;
          batch++;
          el.setAttribute("data-revealed", "");
          io.unobserve(el);
        }
        window.clearTimeout(batchTimer);
        batchTimer = window.setTimeout(() => (batch = 0), 100);
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    els.forEach((el) => {
      if (!el.hasAttribute("data-revealed")) io.observe(el);
    });
    // Safety net: anything in the first viewport is visible by the deadline.
    const deadline = window.setTimeout(() => {
      document.querySelectorAll<HTMLElement>(SELECTOR).forEach((el) => {
        if (el.getBoundingClientRect().top < window.innerHeight) {
          el.setAttribute("data-revealed", "instant");
        }
      });
    }, REVEAL_DEADLINE_MS);

    stop = () => {
      io.disconnect();
      window.clearTimeout(deadline);
      window.clearTimeout(batchTimer);
      html.classList.remove("js-motion", "js-motion-ready");
      document.querySelectorAll<HTMLElement>(SELECTOR).forEach((el) => {
        el.removeAttribute("data-revealed");
        el.style.transitionDelay = "";
      });
    };
  };

  const onChange = () => {
    stop?.();
    stop = undefined;
    if (mq.matches) begin();
  };
  if (mq.matches) begin();
  mq.addEventListener("change", onChange);
  return () => {
    mq.removeEventListener("change", onChange);
    stop?.();
  };
}
