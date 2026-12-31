import type gsapType from "gsap";

/** Hero intro budget (REQ-002): everything visible and settled within 1.2 s. */
export const HERO_INTRO_MAX_SECONDS = 1.2;

type Targets = {
  background: gsap.TweenTarget;
  chars: gsap.TweenTarget;
  fades: gsap.TweenTarget[];
};

/**
 * Builds the hero intro timeline. Only opacity/transform properties are
 * animated. Total duration is asserted in tests to be <= HERO_INTRO_MAX_SECONDS.
 */
export function buildHeroIntro(
  g: typeof gsapType,
  { background, chars, fades }: Targets,
  onComplete?: () => void,
) {
  const tl = g.timeline({ defaults: { ease: "power3.out" }, onComplete });
  tl.from(background, { opacity: 0, scale: 1.08, duration: 0.7 }, 0);
  tl.from(
    chars,
    {
      opacity: 0,
      yPercent: 60,
      duration: 0.55,
      stagger: { amount: 0.45 },
    },
    0.05,
  );
  fades.forEach((target, i) => {
    tl.from(target, { opacity: 0, y: 16, duration: 0.45 }, 0.45 + i * 0.15);
  });
  return tl;
}
