import { demo } from "@/content/demo";
import type { RunDeps } from "@/lib/demo/run";
import type {
  DemoEvent,
  DemoLlm,
  RateLimitPort,
  SpendPort,
} from "@/lib/demo/types";

export const config = structuredClone(demo);
export const contexts = {
  projects: JSON.stringify([{ id: "alpha", title: "Alpha" }]),
  skills: JSON.stringify({ skills: [] }),
  projectIds: ["alpha"],
};

/** In-memory limiter with real counting (per-IP 10 min window only). */
export function memLimiter(
  max: number,
): RateLimitPort & { hits: Map<string, number> } {
  const hits = new Map<string, number>();
  return {
    hits,
    async consume(ip) {
      const n = (hits.get(ip) ?? 0) + 1;
      hits.set(ip, n);
      return { ok: n <= max };
    },
    async remaining(ip) {
      return Math.max(0, max - (hits.get(ip) ?? 0));
    },
  };
}

/** In-memory spend store with the same atomic reserve semantics as the Lua script. */
export function memSpend(over: { dailyCap?: number } = {}) {
  const spend = new Map<string, number>();
  let live = 0;
  let daily = 0;
  const port: SpendPort = {
    async reserve(month, usd, cap) {
      const cur = spend.get(month) ?? 0;
      if (cur + usd > cap) return false;
      spend.set(month, cur + usd);
      return true;
    },
    async settle(month, reserved, actual) {
      spend.set(month, (spend.get(month) ?? 0) + (actual - reserved));
    },
    async exhausted(month, cap) {
      return (spend.get(month) ?? 0) >= cap;
    },
    async takeDaily(_d, cap) {
      return ++daily <= (over.dailyCap ?? cap);
    },
    async takeSlot(max) {
      if (live + 1 > max) return false;
      live++;
      return true;
    },
    async releaseSlot() {
      live--;
    },
  };
  return { port, spend, live: () => live };
}

export function fakeLlm(
  opts: { fail?: "plan" | "write"; hang?: boolean; text?: string[] } = {},
) {
  const calls = { plan: 0, specialist: 0, write: 0 };
  const llm: DemoLlm = {
    async plan({ signal }) {
      calls.plan++;
      if (opts.hang)
        await new Promise((_, rej) =>
          signal.addEventListener("abort", () => rej(new Error("aborted"))),
        );
      if (opts.fail === "plan") throw new Error("provider down sk-secret");
      return {
        value: { agents: ["projects", "skills"], focus: "f" },
        usage: { inputTokens: 100, outputTokens: 20 },
      };
    },
    async specialist({ agent }) {
      calls.specialist++;
      return {
        text: `notes ${agent}`,
        usage: { inputTokens: 200, outputTokens: 50 },
      };
    },
    write() {
      calls.write++;
      return {
        textStream: (async function* () {
          if (opts.fail === "write") throw new Error("stream broke");
          for (const t of opts.text ?? [
            "Alpha ",
            "[project:alpha] ",
            "is ",
            "great.",
          ])
            yield t;
        })(),
        usage: Promise.resolve({ inputTokens: 300, outputTokens: 80 }),
      };
    },
  };
  return { llm, calls };
}

export function deps(over: Partial<RunDeps>): RunDeps {
  return { config, contexts, llm: null, limiter: null, spend: null, ...over };
}

export async function collect(gen: AsyncGenerator<DemoEvent>) {
  const out: DemoEvent[] = [];
  for await (const e of gen) out.push(e);
  return out;
}

export const last = (e: DemoEvent[]) => e[e.length - 1];
