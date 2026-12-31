import "server-only";
import { Redis } from "@upstash/redis";
import { getContent } from "../content";
import { getEnv } from "../env";
import { buildContexts } from "./context";
import { createLlm } from "./llm";
import { createRateLimiter, createSpendStore } from "./redis";
import type { RunDeps } from "./run";

export const FALLBACK_HASH_SECRET = "portfolio-demo-default-secret";

/** Builds dependencies from env. Anything missing yields null ports, which run as replay. */
export function createRuntime(): {
  deps: RunDeps;
  live: boolean;
  hashSecret: string;
} {
  const env = getEnv();
  const content = getContent();
  const contexts = buildContexts(content);
  const redis =
    env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN
      ? new Redis({
          url: env.UPSTASH_REDIS_REST_URL,
          token: env.UPSTASH_REDIS_REST_TOKEN,
        })
      : null;
  const config = {
    ...content.demo,
    limits: { ...content.demo.limits, monthlyUsd: env.DEMO_MONTHLY_BUDGET_USD },
  };
  const live = env.DEMO_MODE === "live" && !!env.ANTHROPIC_API_KEY && !!redis;
  return {
    live,
    hashSecret: env.DEMO_HASH_SECRET ?? FALLBACK_HASH_SECRET,
    deps: {
      config,
      contexts,
      llm: live ? createLlm(env.ANTHROPIC_API_KEY!, config.model) : null,
      limiter: redis ? createRateLimiter(redis, config.limits) : null,
      spend: redis ? createSpendStore(redis) : null,
    },
  };
}
