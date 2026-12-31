import type { DemoConfig } from "@/lib/content-schemas";

// Limits per SRD A11 (perIp10m/perIpDay/monthlyUsd) and the SLD defaults for the rest.
// Replay files are recorded by `pnpm demo:record` (scripts/record-replays.ts); the
// replay id of suggested prompt N (1-based) is `sN`.
export const demo: DemoConfig = {
  suggestedPrompts: [
    "What has this engineer built with multi-agent systems?",
    "Which projects combine AI and full-stack work?",
    "Summarise their experience in two sentences.",
  ],
  replayFiles: ["replays/s1.json", "replays/s2.json", "replays/s3.json"],
  limits: {
    perIp10m: 5,
    perIpDay: 20,
    globalDay: 200,
    monthlyUsd: 20,
    maxInputChars: 300,
    maxOutputTokens: 1024,
    timeoutMs: 30000,
    maxConcurrent: 5,
  },
  // Conservative Haiku-class list prices; raise them if the provider's change.
  pricing: { inputUsdPerMTok: 1, outputUsdPerMTok: 5 },
  model: "claude-haiku-5-5",
};
