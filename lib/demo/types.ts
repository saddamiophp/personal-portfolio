export type AgentName = "planner" | "projects" | "skills" | "writer";
export type FallbackReason =
  "rate_limited" | "budget" | "provider_error" | "timeout";

export type Usage = { inputTokens: number; outputTokens: number };

/** SSE events of POST /api/demo/run (SRD 5.5). */
export type DemoEvent =
  | {
      type: "step";
      agent: AgentName;
      status: "start" | "done";
      detail: string;
    }
  | { type: "token"; agent: "writer"; text: string }
  | { type: "done"; usage: Usage }
  | { type: "fallback"; reason: FallbackReason; replayId: string };

export type Plan = {
  /** Specialists to consult; empty when the question is off-topic. */
  agents: Array<"projects" | "skills">;
  focus: string;
};

/** The three model-backed roles. Injected so tests never touch a provider. */
export interface DemoLlm {
  plan(i: {
    prompt: string;
    signal: AbortSignal;
    maxOutputTokens: number;
  }): Promise<{ value: Plan; usage: Usage }>;
  specialist(i: {
    agent: "projects" | "skills";
    prompt: string;
    focus: string;
    context: string;
    signal: AbortSignal;
    maxOutputTokens: number;
  }): Promise<{ text: string; usage: Usage }>;
  write(i: {
    prompt: string;
    notes: Array<{ agent: "projects" | "skills"; text: string }>;
    signal: AbortSignal;
    maxOutputTokens: number;
  }): { textStream: AsyncIterable<string>; usage: Promise<Usage> };
}

/** Per-visitor rate limiting (hashed IP keys only). */
export interface RateLimitPort {
  /** Consumes one run from both windows. */
  consume(ipHash: string): Promise<{ ok: boolean }>;
  remaining(ipHash: string): Promise<number>;
}

/** Aggregate counters: spend, global daily runs, live-run concurrency. */
export interface SpendPort {
  /** Atomically reserves `usd`; false if it would exceed `capUsd` for the month. */
  reserve(month: string, usd: number, capUsd: number): Promise<boolean>;
  /** Replaces a reservation with actual spend (delta may be negative). */
  settle(month: string, reservedUsd: number, actualUsd: number): Promise<void>;
  /** True while the month is at or over the cap. */
  exhausted(month: string, capUsd: number): Promise<boolean>;
  /** Counts one run today; false once `cap` is exceeded. */
  takeDaily(day: string, cap: number): Promise<boolean>;
  takeSlot(max: number): Promise<boolean>;
  releaseSlot(): Promise<void>;
}
