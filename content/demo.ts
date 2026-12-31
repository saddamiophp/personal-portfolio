import type { DemoConfig } from "@/lib/content-schemas";

// Limits per SRD A11 (perIp10m/perIpDay/monthlyUsd) and the SLD defaults for the rest.
export const demo: DemoConfig = {
  suggestedPrompts: [
    "What has this engineer built with multi-agent systems?",
    "Which projects combine AI and full-stack work?",
    "Summarise their experience in two sentences.",
  ],
  replayFiles: [],
  limits: {
    perIp10m: 5,
    perIpDay: 20,
    globalDay: 200,
    monthlyUsd: 20,
    maxInputChars: 500,
    maxOutputTokens: 1024,
    timeoutMs: 30000,
  },
  model: "claude-haiku-5-5",
};
