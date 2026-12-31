import { z } from "zod";
import type { AgentName } from "./types";

export const replaySchema = z.object({
  id: z.string().regex(/^s\d{1,2}$/),
  prompt: z.string().min(1),
  /** "live": recorded from the provider. "offline": composed from site content (no key needed). */
  source: z.enum(["live", "offline"]),
  recordedAt: z.string(),
  events: z.array(
    z.union([
      z.object({
        type: z.literal("step"),
        agent: z.enum([
          "planner",
          "projects",
          "skills",
          "writer",
        ] satisfies AgentName[]),
        status: z.enum(["start", "done"]),
        detail: z.string(),
      }),
      z.object({
        type: z.literal("token"),
        agent: z.literal("writer"),
        text: z.string(),
      }),
      z.object({
        type: z.literal("done"),
        usage: z.object({ inputTokens: z.number(), outputTokens: z.number() }),
      }),
    ]),
  ),
});
export type Replay = z.infer<typeof replaySchema>;

const STOP = new Set(
  "a an and are as at be by can for from has have how i in is it of on or the their they this to what which with who you your".split(
    " ",
  ),
);
const words = (s: string) =>
  s
    .toLowerCase()
    .match(/[a-z0-9]+/g)
    ?.filter((w) => !STOP.has(w)) ?? [];

/** Replay id for a request: the chosen suggestion, else the closest suggested prompt by keyword overlap. */
export function pickReplayId(
  suggestedPrompts: string[],
  prompt: string,
  suggestedId?: string,
): string {
  const n = suggestedPrompts.length;
  const byId = suggestedId && /^s(\d+)$/.exec(suggestedId);
  if (byId && Number(byId[1]) >= 1 && Number(byId[1]) <= n) return suggestedId!;
  const q = new Set(words(prompt));
  let best = 0;
  let bestScore = -1;
  suggestedPrompts.forEach((p, i) => {
    const score = words(p).filter((w) => q.has(w)).length;
    if (score > bestScore) {
      best = i;
      bestScore = score;
    }
  });
  return `s${best + 1}`;
}
