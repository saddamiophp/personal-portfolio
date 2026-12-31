import { z } from "zod";

// Zod 4 probes `Function("")` for JIT; under our CSP (no unsafe-eval) Firefox logs a violation.
z.config({ jitless: true });

/** SRD 5.5: prompt is 1-300 chars. Enforced client-side here and server-side by the API. */
export const MAX_PROMPT_CHARS = 300;

export const AGENTS = ["planner", "projects", "skills", "writer"] as const;
export type AgentId = (typeof AGENTS)[number];

export const FALLBACK_REASONS = [
  "rate_limited",
  "budget",
  "provider_error",
  "timeout",
] as const;
export type FallbackReason = (typeof FALLBACK_REASONS)[number];

const agent = z.enum(AGENTS);

/** SSE event contract from SRD 5.5 (POST /api/demo/run). */
export const demoEventSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("step"),
    agent,
    status: z.enum(["start", "done"]),
    detail: z.string().optional().default(""),
  }),
  z.object({
    type: z.literal("token"),
    agent: z.literal("writer"),
    text: z.string(),
  }),
  z.object({
    type: z.literal("done"),
    usage: z
      .object({ inputTokens: z.number(), outputTokens: z.number() })
      .optional(),
  }),
  z.object({
    type: z.literal("fallback"),
    reason: z.enum(FALLBACK_REASONS),
    replayId: z.string().optional(),
  }),
]);
export type DemoEvent = z.infer<typeof demoEventSchema>;

/** GET /api/demo/status */
export const demoStatusSchema = z.object({
  mode: z.enum(["live", "replay"]),
  remainingForYou: z.number(),
});
export type DemoStatus = z.infer<typeof demoStatusSchema>;

/** public/replays/<id>.json: a recorded run, played back on any fallback. */
export const replaySchema = z.object({
  id: z.string(),
  prompt: z.string(),
  events: z.array(demoEventSchema).min(1),
});
export type Replay = z.infer<typeof replaySchema>;

export type PromptCheck =
  { ok: true; prompt: string } | { ok: false; message: string };

/** Client-side prompt validation with friendly messages (never silently truncates). */
export function checkPrompt(raw: string): PromptCheck {
  const prompt = raw.trim();
  if (!prompt)
    return { ok: false, message: "Type a question or pick a suggestion." };
  if (raw.length > MAX_PROMPT_CHARS) {
    const over = raw.length - MAX_PROMPT_CHARS;
    return {
      ok: false,
      message: `That's ${over} character${over === 1 ? "" : "s"} over the ${MAX_PROMPT_CHARS}-character limit. Please shorten your question.`,
    };
  }
  return { ok: true, prompt };
}
