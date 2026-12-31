import type { DemoEvent } from "./contract";

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    if (signal.aborted) return resolve();
    const t = setTimeout(resolve, ms);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(t);
        resolve();
      },
      { once: true },
    );
  });

/** Pause before each replayed event, so a replay feels like a live run. */
export function replayDelay(e: DemoEvent): number {
  switch (e.type) {
    case "step":
      return e.status === "start" ? 450 : 650;
    case "token":
      return 35;
    default:
      return 200;
  }
}

/** Feed a recorded run to `onEvent` with realistic pacing. Stops when `signal` aborts. */
export async function playReplay(
  events: DemoEvent[],
  onEvent: (e: DemoEvent) => void,
  signal: AbortSignal,
  delay: (e: DemoEvent) => number = replayDelay,
): Promise<void> {
  for (const e of events) {
    await sleep(delay(e), signal);
    if (signal.aborted) return;
    onEvent(e);
  }
}
