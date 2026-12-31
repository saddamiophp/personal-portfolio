import type { DemoConfig } from "../content-schemas";
import type { Usage } from "./types";

export const MICRO = 1_000_000;

/** Per-call output token allocation; the total never exceeds limits.maxOutputTokens. */
export function tokenPlan(maxTotal: number, specialists: number) {
  const planner = 128;
  const specialist = 192;
  const writer = Math.max(256, maxTotal - planner - specialist * specialists);
  return { planner, specialist, writer };
}

export function costUsd(u: Usage, p: DemoConfig["pricing"]): number {
  return (
    (u.inputTokens * p.inputUsdPerMTok + u.outputTokens * p.outputUsdPerMTok) /
    MICRO
  );
}

/** ~3 chars per token is deliberately pessimistic for English/JSON. */
export const estimateTokens = (chars: number) => Math.ceil(chars / 3);

/**
 * Worst-case cost of one run: planner + 2 specialists + writer, each reading
 * the full context and emitting its full output allocation. Reserved up-front
 * so concurrent runs cannot overshoot the monthly cap (SEC-001).
 */
export function worstCaseUsd(
  cfg: DemoConfig,
  contextChars: number,
  promptChars: number,
): number {
  const t = tokenPlan(cfg.limits.maxOutputTokens, 2);
  const sys = 800; // system prompts + framing
  const inTok = estimateTokens(contextChars + promptChars + sys);
  const writerIn = estimateTokens(promptChars + sys) + 2 * t.specialist;
  return costUsd(
    {
      inputTokens: inTok * 3 + writerIn,
      outputTokens: t.planner + 2 * t.specialist + t.writer,
    },
    cfg.pricing,
  );
}

/** UTC month and day keys. */
export const monthKey = (d: Date) => d.toISOString().slice(0, 7);
export const dayKey = (d: Date) => d.toISOString().slice(0, 10);
