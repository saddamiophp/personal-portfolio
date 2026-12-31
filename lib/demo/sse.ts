import type { DemoEvent } from "./types";

export const SSE_HEADERS = {
  "Content-Type": "text/event-stream; charset=utf-8",
  "Cache-Control": "no-store, no-transform",
  Connection: "keep-alive",
  "X-Accel-Buffering": "no",
} as const;

const enc = new TextEncoder();
export const frame = (e: DemoEvent) =>
  enc.encode(`data: ${JSON.stringify(e)}\n\n`);

/** Pipes demo events to an SSE body. A thrown error becomes a provider_error fallback. */
export function toSseStream(
  events: AsyncGenerator<DemoEvent>,
  replayId: string,
): ReadableStream<Uint8Array> {
  return new ReadableStream({
    async pull(controller) {
      try {
        const r = await events.next();
        if (r.done) controller.close();
        else controller.enqueue(frame(r.value));
      } catch {
        controller.enqueue(
          frame({ type: "fallback", reason: "provider_error", replayId }),
        );
        controller.close();
      }
    },
    async cancel() {
      await events.return(undefined); // runs the generator's cleanup (spend settle)
    },
  });
}

/** A one-event stream used when the request is valid but the demo cannot run. */
export function fallbackStream(
  reason: "provider_error" | "rate_limited" | "budget" | "timeout",
  replayId: string,
) {
  return new ReadableStream<Uint8Array>({
    start(c) {
      c.enqueue(frame({ type: "fallback", reason, replayId }));
      c.close();
    },
  });
}
