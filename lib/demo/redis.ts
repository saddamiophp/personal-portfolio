import { Ratelimit } from "@upstash/ratelimit";
import type { Redis } from "@upstash/redis";
import { MICRO } from "./budget";
import type { RateLimitPort, SpendPort } from "./types";

const DAY_S = 24 * 60 * 60;

/**
 * Per-IP limits. Keys are `rl:<window>:<hmac(ip)>`; the library sets each key's
 * TTL to its window (10 min, 24 h), so no IP-derived key outlives 24 h (REQ-025).
 */
export function createRateLimiter(
  redis: Redis,
  limits: { perIp10m: number; perIpDay: number },
): RateLimitPort {
  const short = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(limits.perIp10m, "10 m"),
    prefix: "rl:10m",
    analytics: false,
  });
  const day = new Ratelimit({
    redis,
    limiter: Ratelimit.fixedWindow(limits.perIpDay, "1 d"),
    prefix: "rl:1d",
    analytics: false,
  });
  return {
    async consume(ipHash) {
      const [a, b] = await Promise.all([
        short.limit(ipHash),
        day.limit(ipHash),
      ]);
      return { ok: a.success && b.success };
    },
    async remaining(ipHash) {
      const [a, b] = await Promise.all([
        short.getRemaining(ipHash),
        day.getRemaining(ipHash),
      ]);
      return Math.max(0, Math.min(a.remaining, b.remaining));
    },
  };
}

// Atomic check-and-add so parallel runs cannot all pass against a stale counter.
const RESERVE = `
local cur = tonumber(redis.call('GET', KEYS[1]) or '0')
if cur + tonumber(ARGV[1]) > tonumber(ARGV[2]) then return 0 end
redis.call('INCRBY', KEYS[1], ARGV[1])
redis.call('EXPIRE', KEYS[1], ARGV[3])
return 1`;

/** Aggregate counters only (no per-visitor data): demo:spend:<month> (micro-USD), demo:day:<day>, demo:live. */
export function createSpendStore(redis: Redis): SpendPort {
  const micro = (usd: number) => Math.ceil(usd * MICRO);
  return {
    async reserve(month, usd, capUsd) {
      const r = await redis.eval(
        RESERVE,
        [`demo:spend:${month}`],
        [micro(usd), micro(capUsd), 40 * DAY_S],
      );
      return Number(r) === 1;
    },
    async settle(month, reservedUsd, actualUsd) {
      const delta = micro(actualUsd) - micro(reservedUsd);
      if (delta !== 0) await redis.incrby(`demo:spend:${month}`, delta);
    },
    async exhausted(month, capUsd) {
      const cur = Number((await redis.get(`demo:spend:${month}`)) ?? 0);
      return cur >= micro(capUsd);
    },
    async takeDaily(day, cap) {
      const key = `demo:day:${day}`;
      const n = await redis.incr(key);
      if (n === 1) await redis.expire(key, 2 * DAY_S);
      return n <= cap;
    },
    async takeSlot(max) {
      const n = await redis.incr("demo:live");
      await redis.expire("demo:live", 120); // self-heals if a run dies without releasing
      if (n > max) {
        await redis.decr("demo:live");
        return false;
      }
      return true;
    },
    async releaseSlot() {
      await redis.decr("demo:live");
    },
  };
}
