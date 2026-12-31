import "server-only";
import { z } from "zod";

/**
 * Server-only, Zod-validated environment. Never import from client code
 * ("server-only" fails the build if you do). Secrets are optional at M0 and
 * become required when the demo route lands.
 */
const schema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  VERCEL_ENV: z.enum(["development", "preview", "production"]).optional(),
  ANTHROPIC_API_KEY: z.string().min(1).optional(),
  UPSTASH_REDIS_REST_URL: z.url().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().min(1).optional(),
  DEMO_MONTHLY_BUDGET_USD: z.coerce.number().positive().default(20),
  /** HMAC key for hashing visitor IPs into rate-limit keys. Set a random value in production. */
  DEMO_HASH_SECRET: z.string().min(16).optional(),
  DEMO_MODE: z.enum(["live", "replay"]).default("replay"),
});

export type Env = z.infer<typeof schema>;

export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = schema.safeParse(source);
  if (!result.success) {
    const fields = result.error.issues.map((i) => i.path.join(".")).join(", ");
    // Report field names only: never echo values.
    throw new Error(`Invalid environment variables: ${fields}`);
  }
  return result.data;
}

let cached: Env | undefined;
export function getEnv(): Env {
  return (cached ??= parseEnv(process.env));
}
