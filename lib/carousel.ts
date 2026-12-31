/** Wrap-around index step. */
export function stepIndex(current: number, count: number, dir: 1 | -1) {
  if (count <= 0) return 0;
  return (current + dir + count) % count;
}

/** Auto-advance only when motion is allowed, not paused and not being interacted with (REQ-008). */
export function shouldAutoplay(opts: {
  reducedMotion: boolean;
  paused: boolean;
  interacting: boolean;
  count: number;
}) {
  return (
    !opts.reducedMotion && !opts.paused && !opts.interacting && opts.count > 1
  );
}

export const AUTOPLAY_MS = 7000;
