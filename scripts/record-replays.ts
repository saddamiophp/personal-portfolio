import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { getContent } from "../lib/content";
import { TODO_MARKER } from "../lib/content-check";
import { buildContexts } from "../lib/demo/context";
import { type Replay, replaySchema } from "../lib/demo/replays";
import { runDemo } from "../lib/demo/run";
import type { DemoEvent } from "../lib/demo/types";

/**
 * Records one replay JSON per suggested prompt into public/replays/sN.json.
 *
 *   ANTHROPIC_API_KEY=... pnpm demo:record            live: runs the real agents once per prompt
 *   pnpm demo:record --offline                        no key: composes the answer from content/*.ts
 *
 * Re-run after changing content/*.ts or the suggested prompts, then commit the
 * files. Prompts are the fixed suggestions from content/demo.ts; no visitor text
 * is ever recorded. Live recording uses in-memory limits (no Redis, no spend counter).
 */
const OUT = "public/replays";
const offline =
  process.argv.includes("--offline") || !process.env.ANTHROPIC_API_KEY;

const content = getContent();
const ctx = buildContexts(content);
const real = (s: string) => s !== TODO_MARKER;

function chunks(text: string): DemoEvent[] {
  return (text.match(/\S+\s*/g) ?? []).map((t) => ({
    type: "token" as const,
    agent: "writer" as const,
    text: t,
  }));
}

function offlineAnswer(prompt: string): {
  agents: ("projects" | "skills")[];
  text: string;
} {
  const p = prompt.toLowerCase();
  const projects = content.projects.filter(
    (x) => real(x.title) && real(x.summary),
  );
  const cite = (x: (typeof projects)[number]) =>
    `${x.title} [project:${x.id}]: ${x.summary}`;
  if (/experience|career|background/.test(p)) {
    const roles = content.experience.filter(
      (e) => real(e.role) && real(e.company),
    );
    const text = roles.length
      ? `Experience so far: ${roles.map((r) => `${r.role} at ${r.company}`).join("; ")}.`
      : `${content.profile.headline}. The detailed work history is still being added to this site.`;
    return { agents: ["skills"], text };
  }
  const wanted = /multi-agent|agent/.test(p)
    ? projects.filter((x) => x.category !== "fullstack")
    : /combine|ai/.test(p)
      ? projects.filter((x) => x.category === "both" || x.category === "ai")
      : projects;
  if (wanted.length === 0)
    return {
      agents: ["projects", "skills"],
      text: `None of the projects published on this site is tagged as AI work yet; the featured ones so far are ${projects.map((x) => cite(x)).join(" ")} More are being added.`,
    };
  return { agents: ["projects"], text: wanted.map(cite).join(" ") };
}

function composeOffline(prompt: string): DemoEvent[] {
  const { agents, text } = offlineAnswer(prompt);
  const ev: DemoEvent[] = [
    {
      type: "step",
      agent: "planner",
      status: "start",
      detail: "Routing the question",
    },
    {
      type: "step",
      agent: "planner",
      status: "done",
      detail: `Consulting ${agents.join(" + ")}`,
    },
  ];
  for (const a of agents)
    ev.push({
      type: "step",
      agent: a,
      status: "start",
      detail: "Reading site content",
    });
  for (const a of agents)
    ev.push({ type: "step", agent: a, status: "done", detail: "Notes ready" });
  ev.push({
    type: "step",
    agent: "writer",
    status: "start",
    detail: "Composing the answer",
  });
  ev.push(...chunks(text));
  ev.push({
    type: "step",
    agent: "writer",
    status: "done",
    detail: "Answer complete",
  });
  ev.push({ type: "done", usage: { inputTokens: 0, outputTokens: 0 } });
  return ev;
}

async function recordLive(prompt: string): Promise<DemoEvent[]> {
  const { createLlm } = await import("../lib/demo/llm");
  const llm = createLlm(process.env.ANTHROPIC_API_KEY!, content.demo.model);
  const counters = new Map<string, number>();
  const events: DemoEvent[] = [];
  for await (const e of runDemo(
    {
      config: content.demo,
      llm,
      contexts: ctx,
      limiter: {
        consume: async () => ({ ok: true }),
        remaining: async () => 1,
      },
      spend: {
        reserve: async () => true,
        settle: async () => {},
        exhausted: async () => false,
        takeDaily: async () => true,
        takeSlot: async () => true,
        releaseSlot: async () => {},
      },
    },
    { prompt, ipHash: "recorder" },
  )) {
    if (e.type === "fallback")
      throw new Error(`live recording failed: ${e.reason}`);
    events.push(e);
    counters.set(e.type, (counters.get(e.type) ?? 0) + 1);
  }
  return events;
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const { suggestedPrompts, replayFiles } = content.demo;
  for (const [i, prompt] of suggestedPrompts.entries()) {
    const id = `s${i + 1}`;
    const replay: Replay = replaySchema.parse({
      id,
      prompt,
      source: offline ? "offline" : "live",
      recordedAt: new Date().toISOString(),
      events: offline ? composeOffline(prompt) : await recordLive(prompt),
    });
    writeFileSync(
      join(OUT, `${id}.json`),
      JSON.stringify(replay, null, 2) + "\n",
    );
    console.log(
      `recorded ${OUT}/${id}.json (${replay.source}, ${replay.events.length} events)`,
    );
    if (!replayFiles.includes(`replays/${id}.json`))
      console.warn(
        `add "replays/${id}.json" to replayFiles in content/demo.ts`,
      );
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : String(e));
  process.exit(1);
});
