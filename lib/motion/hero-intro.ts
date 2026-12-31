/**
 * Hero intro (REQ-002): kinetic headline + layered background, built on the
 * Web Animations API so no animation library is parsed or executed on the
 * critical path (REQ-020). Only opacity/transform are animated, so every
 * animation runs on the compositor.
 */

/** Hero intro budget (REQ-002): everything visible and settled within 1.2 s. */
export const HERO_INTRO_MAX_SECONDS = 1.2;

export type IntroStep = {
  target: "background" | "char" | "fade";
  /** Index within its target group. */
  index: number;
  delayMs: number;
  durationMs: number;
  from: { opacity: number; transform: string };
};

/** Pure timing plan (unit tested): one step per animated element. */
export function planHeroIntro(charCount: number, fadeCount: number) {
  const steps: IntroStep[] = [
    {
      target: "background",
      index: 0,
      delayMs: 0,
      durationMs: 600,
      from: { opacity: 0, transform: "scale(1.08)" },
    },
  ];
  const stagger = charCount > 1 ? 380 / (charCount - 1) : 0;
  for (let i = 0; i < charCount; i++) {
    steps.push({
      target: "char",
      index: i,
      delayMs: 30 + i * stagger,
      durationMs: 500,
      from: { opacity: 0, transform: "translateY(60%)" },
    });
  }
  for (let i = 0; i < fadeCount; i++) {
    steps.push({
      target: "fade",
      index: i,
      delayMs: 380 + i * 110,
      durationMs: 400,
      from: { opacity: 0, transform: "translateY(16px)" },
    });
  }
  const totalSeconds = Math.max(
    ...steps.map((s) => (s.delayMs + s.durationMs) / 1000),
  );
  return { steps, totalSeconds };
}

// power3.out
const EASE = "cubic-bezier(0.215, 0.61, 0.355, 1)";

/**
 * Splits the headline into per-character spans. The phrase stays a single
 * accessible name (aria-label on the group); the visual pieces are hidden from
 * assistive tech. Returns the characters and a revert function.
 */
export function splitHeadline(el: HTMLElement) {
  const text = (el.textContent ?? "").trim();
  const original = Array.from(el.childNodes);
  const hadLabel = el.getAttribute("aria-label");
  el.setAttribute("aria-label", text);
  const chars: HTMLElement[] = [];
  const frag = document.createDocumentFragment();
  text.split(" ").forEach((word, w, words) => {
    const wordEl = document.createElement("span");
    wordEl.setAttribute("aria-hidden", "true");
    wordEl.style.display = "inline-block";
    wordEl.style.whiteSpace = "nowrap";
    for (const ch of Array.from(word)) {
      const c = document.createElement("span");
      c.setAttribute("aria-hidden", "true");
      c.style.display = "inline-block";
      c.textContent = ch;
      chars.push(c);
      wordEl.appendChild(c);
    }
    frag.appendChild(wordEl);
    if (w < words.length - 1) frag.appendChild(document.createTextNode(" "));
  });
  el.replaceChildren(frag);
  return {
    chars,
    revert() {
      el.replaceChildren(...original);
      if (hadLabel === null) el.removeAttribute("aria-label");
      else el.setAttribute("aria-label", hadLabel);
    },
  };
}

type Targets = {
  background: HTMLElement;
  chars: HTMLElement[];
  fades: HTMLElement[];
};

/** Plays the intro. Calls `onComplete` once every animation has finished. */
export function playHeroIntro(
  { background, chars, fades }: Targets,
  onComplete?: () => void,
) {
  const { steps } = planHeroIntro(chars.length, fades.length);
  const animations = steps.map((s) => {
    const el =
      s.target === "background"
        ? background
        : s.target === "char"
          ? chars[s.index]!
          : fades[s.index]!;
    return el.animate([s.from, { opacity: 1, transform: "none" }], {
      duration: s.durationMs,
      delay: s.delayMs,
      easing: EASE,
      // "backwards" keeps the element hidden during its delay; once finished it
      // returns to its natural (fully visible) style.
      fill: "backwards",
    });
  });
  let cancelled = false;
  void Promise.all(animations.map((a) => a.finished)).then(
    () => {
      if (!cancelled) onComplete?.();
    },
    () => {},
  );
  return () => {
    cancelled = true;
    animations.forEach((a) => a.cancel());
  };
}

/**
 * Ambient layered background: slow transform-only drifts on the compositor.
 * Returns a cancel function.
 */
export function playAmbientLayers(layers: HTMLElement[]) {
  const animations = layers.map((layer, i) =>
    layer.animate(
      [
        { transform: "translate(0, 0) scale(1)" },
        {
          transform: `translate(${i % 2 ? -12 : 12}%, ${i % 2 ? 10 : -10}%) scale(1.12)`,
        },
      ],
      {
        duration: (9 + i * 3) * 1000,
        easing: "ease-in-out",
        direction: "alternate",
        iterations: Infinity,
      },
    ),
  );
  return () => animations.forEach((a) => a.cancel());
}
