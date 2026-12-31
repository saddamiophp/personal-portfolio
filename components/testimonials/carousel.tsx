"use client";

import { useEffect, useState } from "react";
import { AUTOPLAY_MS, shouldAutoplay, stepIndex } from "@/lib/carousel";
import type { Testimonial } from "@/lib/content-schemas";
import { useReducedMotion } from "@/lib/motion/hooks";

const navBtn = "glass min-h-11 rounded-full px-5";

/** Accessible testimonial carousel (REQ-008): pause control, no autoplay under reduced motion. */
export function TestimonialCarousel({ items }: { items: Testimonial[] }) {
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const count = items.length;
  const autoplay = shouldAutoplay({
    reducedMotion: reduced,
    paused,
    interacting,
    count,
  });

  useEffect(() => {
    if (!autoplay) return;
    const id = setInterval(
      () => setIndex((i) => stepIndex(i, count, 1)),
      AUTOPLAY_MS,
    );
    return () => clearInterval(id);
  }, [autoplay, count]);

  const t = items[index];
  return (
    <div
      role="group"
      aria-roledescription="carousel"
      aria-label="Testimonials"
      data-autoplay={autoplay}
      onMouseEnter={() => setInteracting(true)}
      onMouseLeave={() => setInteracting(false)}
      onFocus={() => setInteracting(true)}
      onBlur={() => setInteracting(false)}
    >
      <div
        // Announce slide changes only when the user drives them (not during autoplay).
        aria-live={autoplay ? "off" : "polite"}
        role="group"
        aria-roledescription="slide"
        aria-label={`${index + 1} of ${count}`}
        className="glass rounded-2xl p-8 md:p-12"
      >
        <figure className="flex flex-col gap-6">
          <blockquote className="font-display max-w-3xl text-2xl leading-snug md:text-3xl">
            <p>&ldquo;{t.quote}&rdquo;</p>
          </blockquote>
          <figcaption className="flex items-center gap-4">
            {t.avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={t.avatar}
                alt=""
                width={48}
                height={48}
                className="size-12 rounded-full object-cover"
              />
            ) : null}
            <span>
              <span className="block font-medium">{t.author}</span>
              <span className="text-muted block text-sm">
                {t.title}, {t.company}
              </span>
            </span>
          </figcaption>
        </figure>
      </div>
      <div className="mt-6 flex items-center gap-3">
        <button
          type="button"
          className={navBtn}
          onClick={() => setIndex((i) => stepIndex(i, count, -1))}
        >
          Previous<span className="sr-only"> testimonial</span>
        </button>
        <button
          type="button"
          className={navBtn}
          onClick={() => setIndex((i) => stepIndex(i, count, 1))}
        >
          Next<span className="sr-only"> testimonial</span>
        </button>
        {!reduced ? (
          <button
            type="button"
            className={navBtn}
            aria-pressed={paused}
            onClick={() => setPaused((p) => !p)}
          >
            {paused ? "Play" : "Pause"}
            <span className="sr-only"> automatic rotation</span>
          </button>
        ) : null}
      </div>
    </div>
  );
}
