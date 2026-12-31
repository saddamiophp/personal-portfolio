import type { DemoConfig } from "../content-schemas";
import { costUsd, dayKey, monthKey, tokenPlan, worstCaseUsd } from "./budget";
import { createCitationFilter } from "./citations";
import { pickReplayId } from "./replays";
import type {
  DemoEvent,
  DemoLlm,
  FallbackReason,
  RateLimitPort,
  SpendPort,
  Usage,
} from "./types";

export type RunDeps = {
  config: DemoConfig;
  /** null when live mode is unavailable (no key, replay mode). */
  llm: DemoLlm | null;
  limiter: RateLimitPort | null;
  spend: SpendPort | null;
  contexts: { projects: string; skills: string; projectIds: string[] };
  now?: () => Date;
};

export type RunInput = {
  prompt: string;
  suggestedId?: string;
  ipHash: string;
  /** Aborts when the client disconnects. */
  signal?: AbortSignal;
};

const add = (a: Usage, b: Usage): Usage => ({
  inputTokens: a.inputTokens + b.inputTokens,
  outputTokens: a.outputTokens + b.outputTokens,
});

class Fallback extends Error {
  constructor(readonly reason: FallbackReason) {
    super(reason);
  }
}

/**
 * Runs one demo request and yields SSE events. The sequence always ends in
 * exactly one `done` or `fallback` event (unless the client went away), and the
 * generator never throws: every failure becomes a `fallback`.
 */
export async function* runDemo(
  deps: RunDeps,
  input: RunInput,
): AsyncGenerator<DemoEvent> {
  const { config, llm, limiter, spend, contexts } = deps;
  const { limits } = config;
  const now = (deps.now ?? (() => new Date()))();
  const replayId = pickReplayId(
    config.suggestedPrompts,
    input.prompt,
    input.suggestedId,
  );
  const fallback = (reason: FallbackReason): DemoEvent => ({
    type: "fallback",
    reason,
    replayId,
  });

  // Fail closed: without every dependency, serve the replay.
  if (!llm || !limiter || !spend) {
    yield fallback("provider_error");
    return;
  }

  const month = monthKey(now);
  const reservation = worstCaseUsd(
    config,
    Math.max(contexts.projects.length, contexts.skills.length),
    input.prompt.length,
  );
  let reserved = false;
  let slot = false;
  let llmStarted = false;
  let usage: Usage = { inputTokens: 0, outputTokens: 0 };
  let completed = false;

  try {
    // 1. Rate limit, then global daily cap, then monthly budget (atomic reserve).
    try {
      if (!(await limiter.consume(input.ipHash)).ok) {
        yield fallback("rate_limited");
        return;
      }
      if (!(await spend.takeDaily(dayKey(now), limits.globalDay))) {
        yield fallback("rate_limited");
        return;
      }
      if (!(await spend.reserve(month, reservation, limits.monthlyUsd))) {
        yield fallback("budget");
        return;
      }
      reserved = true;
      if (!(await spend.takeSlot(limits.maxConcurrent))) {
        yield fallback("rate_limited");
        return;
      }
      slot = true;
    } catch {
      yield fallback("provider_error"); // Redis failure
      return;
    }

    // 2. Run the agents under a hard timeout tied to the client signal.
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), limits.timeoutMs);
    const signal = input.signal
      ? AbortSignal.any([timeout.signal, input.signal])
      : timeout.signal;

    try {
      const tp0 = tokenPlan(limits.maxOutputTokens, 2);
      llmStarted = true;

      yield {
        type: "step",
        agent: "planner",
        status: "start",
        detail: "Routing the question",
      };
      const planned = await llm.plan({
        prompt: input.prompt,
        signal,
        maxOutputTokens: tp0.planner,
      });
      usage = add(usage, planned.usage);
      const agents = [...new Set(planned.value.agents)].slice(0, 2);
      yield {
        type: "step",
        agent: "planner",
        status: "done",
        detail: agents.length
          ? `Consulting ${agents.join(" + ")}`
          : "Off-topic; answering directly",
      };

      const tp = tokenPlan(limits.maxOutputTokens, agents.length);
      for (const a of agents)
        yield {
          type: "step",
          agent: a,
          status: "start",
          detail: "Reading site content",
        };
      const notes = await Promise.all(
        agents.map(async (agent) => {
          const r = await llm.specialist({
            agent,
            prompt: input.prompt,
            focus: planned.value.focus,
            context: agent === "projects" ? contexts.projects : contexts.skills,
            signal,
            maxOutputTokens: tp.specialist,
          });
          usage = add(usage, r.usage);
          return { agent, text: r.text };
        }),
      );
      for (const a of agents)
        yield { type: "step", agent: a, status: "done", detail: "Notes ready" };

      yield {
        type: "step",
        agent: "writer",
        status: "start",
        detail: "Composing the answer",
      };
      const w = llm.write({
        prompt: input.prompt,
        notes,
        signal,
        maxOutputTokens: tp.writer,
      });
      const filter = createCitationFilter(contexts.projectIds);
      for await (const chunk of w.textStream) {
        const text = filter.push(chunk);
        if (text) yield { type: "token", agent: "writer", text };
      }
      const rest = filter.flush();
      if (rest) yield { type: "token", agent: "writer", text: rest };
      usage = add(usage, await w.usage);
      yield {
        type: "step",
        agent: "writer",
        status: "done",
        detail: "Answer complete",
      };

      completed = true;
      yield { type: "done", usage };
    } catch {
      if (input.signal?.aborted) return; // client left; finally still settles spend
      throw new Fallback(timeout.signal.aborted ? "timeout" : "provider_error");
    } finally {
      clearTimeout(timer);
    }
  } catch (e) {
    yield fallback(e instanceof Fallback ? e.reason : "provider_error");
  } finally {
    // Reconcile in every path, including abort/timeout/error (SEC-001). If a
    // run was cut off, usage is unknown, so keep the full reservation.
    const actual = completed
      ? costUsd(usage, config.pricing)
      : llmStarted
        ? reservation
        : 0;
    try {
      if (reserved) await spend.settle(month, reservation, actual);
      if (slot) await spend.releaseSlot();
    } catch {
      /* counters self-heal via TTLs; never throw from cleanup */
    }
  }
}
