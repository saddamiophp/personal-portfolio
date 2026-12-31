import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  chooseReplayId,
  fetchStatus,
  replayIdsFromFiles,
  streamRun,
} from "@/lib/demo-ui/client";
import {
  MAX_PROMPT_CHARS,
  checkPrompt,
  replaySchema,
  type DemoEvent,
} from "@/lib/demo-ui/contract";
import { playReplay } from "@/lib/demo-ui/replay";
import { createSseParser } from "@/lib/demo-ui/sse";
import { demoReducer, initialState, type DemoState } from "@/lib/demo-ui/state";

const frame = (e: unknown) => `data: ${JSON.stringify(e)}\n\n`;

const LIVE_RUN: DemoEvent[] = [
  { type: "step", agent: "planner", status: "start", detail: "" },
  { type: "step", agent: "planner", status: "done", detail: "route" },
  { type: "step", agent: "projects", status: "start", detail: "" },
  { type: "step", agent: "projects", status: "done", detail: "" },
  { type: "step", agent: "writer", status: "start", detail: "" },
  { type: "token", agent: "writer", text: "Hello " },
  { type: "token", agent: "writer", text: "world" },
  { type: "step", agent: "writer", status: "done", detail: "" },
  { type: "done", usage: { inputTokens: 1, outputTokens: 2 } },
];

function sseResponse(chunks: string[], init: ResponseInit = {}) {
  const enc = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(c) {
      for (const ch of chunks) c.enqueue(enc.encode(ch));
      c.close();
    },
  });
  return new Response(body, {
    status: 200,
    headers: { "content-type": "text/event-stream" },
    ...init,
  });
}

async function collect(gen: AsyncGenerator<DemoEvent>) {
  const out: DemoEvent[] = [];
  for await (const e of gen) out.push(e);
  return out;
}

const reduce = (events: DemoEvent[], from = initialState()) =>
  events.reduce<DemoState>(
    (s, event) => demoReducer(s, { kind: "event", event }),
    demoReducer(from, { kind: "start", mode: "live" }),
  );

describe("prompt validation (REQ-006: 300 chars)", () => {
  it("accepts up to exactly 300 characters", () => {
    expect(checkPrompt("x".repeat(MAX_PROMPT_CHARS)).ok).toBe(true);
  });
  it("blocks 301 characters with a friendly message, no truncation", () => {
    const r = checkPrompt("x".repeat(301));
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.message).toMatch(/300/);
      expect(r.message).toMatch(/shorten/i);
    }
  });
  it("blocks empty and whitespace-only input", () => {
    expect(checkPrompt("   ").ok).toBe(false);
  });
});

describe("SSE parser", () => {
  it("parses events split across arbitrary chunk boundaries and CRLF", () => {
    const text = LIVE_RUN.map(frame).join("").replaceAll("\n", "\r\n");
    const p = createSseParser();
    const got: DemoEvent[] = [];
    for (let i = 0; i < text.length; i += 7)
      got.push(...p.push(text.slice(i, i + 7)));
    got.push(...p.flush());
    expect(got).toHaveLength(LIVE_RUN.length);
    expect(got.at(-1)?.type).toBe("done");
  });
  it("drops malformed and unknown events instead of throwing", () => {
    const p = createSseParser();
    const got = p.push(
      ": comment\n\ndata: {not json\n\n" +
        frame({ type: "nope" }) +
        frame({ type: "token", agent: "planner", text: "x" }) +
        frame(LIVE_RUN[0]),
    );
    expect(got).toEqual([{ ...LIVE_RUN[0] }]);
  });
});

describe("state reducer", () => {
  it("walks planner -> specialist -> writer and ends with the answer", () => {
    const s = reduce(LIVE_RUN);
    expect(s.phase).toBe("done");
    expect(s.answer).toBe("Hello world");
    expect(s.log.map((l) => l.agent)).toContain("projects");
    expect(s.nodes).toEqual({
      planner: "done",
      projects: "done",
      skills: "done",
      writer: "done",
    });
    expect(s.announcement).toBe("Answer ready.");
  });
  it("marks nodes active while a step is in flight", () => {
    const s = reduce(LIVE_RUN.slice(0, 3));
    expect(s.nodes.planner).toBe("done");
    expect(s.nodes.projects).toBe("active");
  });
  it("never announces tokens in the aria-live text", () => {
    const s = reduce(LIVE_RUN.slice(0, 6));
    expect(s.announcement).not.toContain("Hello");
  });
  it("a fallback resets to a labelled replay with no raw error text", () => {
    const s = reduce([
      ...LIVE_RUN.slice(0, 6),
      { type: "fallback", reason: "rate_limited", replayId: "s1" },
    ]);
    expect(s.mode).toBe("replay");
    expect(s.fallbackReason).toBe("rate_limited");
    expect(s.answer).toBe("");
    expect(s.log).toHaveLength(0);
    expect(s.announcement).not.toMatch(/error|429|rate_limited/i);
  });
});

describe("streamRun (mocked stream)", () => {
  it("yields the contract events in order", async () => {
    const f = (async () =>
      sseResponse(LIVE_RUN.map(frame))) as unknown as typeof fetch;
    expect(await collect(streamRun({ prompt: "hi" }, f))).toEqual(LIVE_RUN);
  });
  it("turns HTTP 429 into a rate_limited fallback", async () => {
    const f = (async () =>
      new Response('{"error":"x"}', {
        status: 429,
        headers: { "content-type": "application/json" },
      })) as unknown as typeof fetch;
    expect(await collect(streamRun({ prompt: "hi" }, f))).toEqual([
      { type: "fallback", reason: "rate_limited" },
    ]);
  });
  it("turns 5xx, non-SSE bodies and network errors into provider_error fallbacks", async () => {
    const five = (async () =>
      new Response("boom", { status: 500 })) as unknown as typeof fetch;
    const html = (async () =>
      new Response("<html>", {
        headers: { "content-type": "text/html" },
      })) as unknown as typeof fetch;
    const net = (async () => {
      throw new TypeError("network");
    }) as unknown as typeof fetch;
    for (const f of [five, html, net]) {
      expect(await collect(streamRun({ prompt: "hi" }, f))).toEqual([
        { type: "fallback", reason: "provider_error" },
      ]);
    }
  });
  it("falls back when the stream ends before done", async () => {
    const f = (async () =>
      sseResponse([frame(LIVE_RUN[0])])) as unknown as typeof fetch;
    const got = await collect(streamRun({ prompt: "hi" }, f));
    expect(got.at(-1)).toEqual({ type: "fallback", reason: "provider_error" });
  });
  it("passes through a server fallback event with its replayId", async () => {
    const fb = { type: "fallback", reason: "budget", replayId: "s2" };
    const f = (async () => sseResponse([frame(fb)])) as unknown as typeof fetch;
    expect(await collect(streamRun({ prompt: "hi" }, f))).toEqual([fb]);
  });
});

describe("status endpoint", () => {
  it("returns the server status", async () => {
    const f = (async () =>
      Response.json({
        mode: "live",
        remainingForYou: 4,
      })) as unknown as typeof fetch;
    expect(await fetchStatus(f)).toEqual({ mode: "live", remainingForYou: 4 });
  });
  it("defaults to replay mode when the endpoint fails", async () => {
    const f = (async () =>
      new Response("no", { status: 500 })) as unknown as typeof fetch;
    expect((await fetchStatus(f)).mode).toBe("replay");
  });
});

describe("replay", () => {
  it("chooses the server replayId, then the suggestion, then the first", () => {
    const ids = replayIdsFromFiles(["replays/s1.json", "replays/s2.json"]);
    expect(ids).toEqual(["s1", "s2"]);
    expect(chooseReplayId(ids, { replayId: "s2", suggestedId: "s1" })).toBe(
      "s2",
    );
    expect(chooseReplayId(ids, { replayId: "zz", suggestedId: "s2" })).toBe(
      "s2",
    );
    expect(chooseReplayId(ids, {})).toBe("s1");
  });
  it("plays events in order and stops on abort", async () => {
    const seen: string[] = [];
    await playReplay(
      LIVE_RUN,
      (e) => seen.push(e.type),
      new AbortController().signal,
      () => 0,
    );
    expect(seen).toHaveLength(LIVE_RUN.length);

    const ctrl = new AbortController();
    const partial: string[] = [];
    await playReplay(
      LIVE_RUN,
      (e) => {
        partial.push(e.type);
        if (partial.length === 2) ctrl.abort();
      },
      ctrl.signal,
      () => 0,
    );
    expect(partial).toHaveLength(2);
  });
  it("every shipped public/replays/*.json file matches the replay schema and ends in done", () => {
    const dir = "public/replays";
    const files = readdirSync(dir).filter((f) => f.endsWith(".json"));
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      const r = replaySchema.parse(
        JSON.parse(readFileSync(join(dir, f), "utf8")),
      );
      expect(r.events.at(-1)?.type).toBe("done");
    }
  });
});

describe("agent graph is a lazy chunk (REQ-020)", () => {
  function* walk(dir: string): Generator<string> {
    for (const n of readdirSync(dir)) {
      const p = join(dir, n);
      if (statSync(p).isDirectory()) yield* walk(p);
      else if (/\.tsx?$/.test(n)) yield p;
    }
  }
  it("is only imported through next/dynamic", () => {
    const offenders: string[] = [];
    for (const root of ["app", "components", "lib"]) {
      for (const f of walk(root)) {
        const src = readFileSync(f, "utf8");
        const staticImport =
          /^\s*import[^;]*from\s+["'][^"']*agent-graph["']/m.test(src);
        if (staticImport) offenders.push(f);
      }
    }
    expect(offenders).toEqual([]);
    const demo = readFileSync("components/demo/agent-demo.tsx", "utf8");
    expect(demo).toMatch(
      /dynamic\(\s*\(\)\s*=>\s*import\(["']\.\/agent-graph["']\)/,
    );
  });
});
