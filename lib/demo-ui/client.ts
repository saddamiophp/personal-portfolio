import {
  demoStatusSchema,
  replaySchema,
  type DemoEvent,
  type DemoStatus,
  type Replay,
} from "./contract";
import { createSseParser } from "./sse";

type Fetch = typeof fetch;

/** GET /api/demo/status. Any failure means replay mode (never an error to the user). */
export async function fetchStatus(
  f: Fetch = fetch,
  signal?: AbortSignal,
): Promise<DemoStatus> {
  try {
    const res = await f("/api/demo/status", { cache: "no-store", signal });
    if (!res.ok) throw new Error("status");
    return demoStatusSchema.parse(await res.json());
  } catch {
    return { mode: "replay", remainingForYou: 0 };
  }
}

/**
 * POST /api/demo/run and yield contract events. Any transport problem (4xx/5xx
 * incl. 429, non-SSE body, network error, stream ending early) is converted
 * into a synthetic `fallback` event so the caller only ever handles events.
 */
export async function* streamRun(
  body: { prompt: string; suggestedId?: string },
  f: Fetch = fetch,
  signal?: AbortSignal,
): AsyncGenerator<DemoEvent> {
  let finished = false;
  try {
    const res = await f("/api/demo/run", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !res.body || !type.includes("text/event-stream")) {
      yield {
        type: "fallback",
        reason: res.status === 429 ? "rate_limited" : "provider_error",
      };
      return;
    }
    const parser = createSseParser();
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    for (;;) {
      const { value, done } = await reader.read();
      const events = done ? parser.flush() : parser.push(value);
      for (const e of events) {
        yield e;
        if (e.type === "done" || e.type === "fallback") finished = true;
      }
      if (finished) {
        await reader.cancel().catch(() => {});
        return;
      }
      if (done) break;
    }
  } catch {
    if (signal?.aborted) return;
  }
  if (!finished) yield { type: "fallback", reason: "provider_error" };
}

/** Load public/replays/<id>.json. Returns null when missing or malformed. */
export async function loadReplay(
  id: string,
  f: Fetch = fetch,
  signal?: AbortSignal,
): Promise<Replay | null> {
  if (!/^[\w-]+$/.test(id)) return null;
  try {
    const res = await f(`/replays/${id}.json`, { signal });
    if (!res.ok) return null;
    return replaySchema.parse(await res.json());
  } catch {
    return null;
  }
}

/** Pick which replay to play: server-provided id, else the one matching the suggested prompt, else first. */
export function chooseReplayId(
  replayIds: string[],
  opts: { replayId?: string; suggestedId?: string },
): string | undefined {
  if (opts.replayId && replayIds.includes(opts.replayId)) return opts.replayId;
  if (opts.suggestedId && replayIds.includes(opts.suggestedId))
    return opts.suggestedId;
  return replayIds[0];
}

/** Replay file ids derived from content/demo.ts replayFiles ("replays/foo.json" -> "foo"). */
export function replayIdsFromFiles(files: string[]): string[] {
  return files.map((f) => f.replace(/^.*\//, "").replace(/\.json$/, ""));
}
