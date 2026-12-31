import { describe, expect, it } from "vitest";
import { monthKey, worstCaseUsd } from "@/lib/demo/budget";
import { runDemo } from "@/lib/demo/run";
import {
  collect,
  config,
  contexts,
  deps,
  fakeLlm,
  last,
  memLimiter,
  memSpend,
} from "./demo-helpers";

const input = (over: object = {}) => ({
  prompt: "What has this engineer built?",
  ipHash: "ip1",
  ...over,
});

function live(
  over: {
    limiter?: ReturnType<typeof memLimiter>;
    llm?: ReturnType<typeof fakeLlm>;
    spend?: ReturnType<typeof memSpend>;
  } = {},
) {
  const limiter = over.limiter ?? memLimiter(5);
  const llm = over.llm ?? fakeLlm();
  const spend = over.spend ?? memSpend();
  return {
    limiter,
    llm,
    spend,
    d: deps({ llm: llm.llm, limiter, spend: spend.port }),
  };
}

describe("runDemo happy path", () => {
  it("streams planner -> specialists -> writer, then done, and records spend", async () => {
    const t = live();
    const events = await collect(runDemo(t.d, input()));
    expect(events[0]).toMatchObject({
      type: "step",
      agent: "planner",
      status: "start",
    });
    expect(
      events
        .filter((e) => e.type === "token")
        .map((e) => (e as { text: string }).text)
        .join(""),
    ).toBe("Alpha [project:alpha] is great.");
    const done = last(events);
    expect(done).toEqual({
      type: "done",
      usage: { inputTokens: 800, outputTokens: 200 },
    });
    expect(t.llm.calls).toEqual({ plan: 1, specialist: 2, write: 1 });
    // spend = actual cost only (reservation reconciled), and a slot is released
    const spent = t.spend.spend.get(monthKey(new Date()))!;
    expect(spent).toBeCloseTo((800 * 1 + 200 * 5) / 1e6, 9);
    expect(t.spend.live()).toBe(0);
  });

  it("drops citations of projects that are not in the content files", async () => {
    const t = live({
      llm: fakeLlm({
        text: ["Try ", "Ghost [project:ghost] ", "and Alpha [project:alpha]."],
      }),
    });
    const text = (await collect(runDemo(t.d, input())))
      .filter((e) => e.type === "token")
      .map((e) => (e as { text: string }).text)
      .join("");
    expect(text).not.toContain("ghost");
    expect(text).toContain("[project:alpha]");
  });
});

describe("rate limiting (REQ-007)", () => {
  it("the 6th run from one IP within the window gets a fallback and no LLM call", async () => {
    const t = live();
    for (let i = 0; i < 5; i++)
      expect(last(await collect(runDemo(t.d, input())))?.type).toBe("done");
    const callsBefore = t.llm.calls.plan;
    const sixth = await collect(runDemo(t.d, input({ suggestedId: "s2" })));
    expect(sixth).toEqual([
      { type: "fallback", reason: "rate_limited", replayId: "s2" },
    ]);
    expect(t.llm.calls.plan).toBe(callsBefore);
  });

  it("a different IP is not affected", async () => {
    const t = live({ limiter: memLimiter(1) });
    await collect(runDemo(t.d, input()));
    expect(last(await collect(runDemo(t.d, input())))).toMatchObject({
      reason: "rate_limited",
    });
    expect(
      last(await collect(runDemo(t.d, input({ ipHash: "ip2" }))))?.type,
    ).toBe("done");
  });

  it("falls back once the global daily cap is reached", async () => {
    const t = live({ spend: memSpend({ dailyCap: 1 }) });
    await collect(runDemo(t.d, input()));
    expect(
      last(await collect(runDemo(t.d, input({ ipHash: "other" })))),
    ).toMatchObject({
      type: "fallback",
      reason: "rate_limited",
    });
  });

  it("falls back when too many live runs are in flight", async () => {
    const t = live();
    const heldSlots = config.limits.maxConcurrent;
    for (let i = 0; i < heldSlots; i++) await t.spend.port.takeSlot(heldSlots);
    expect(last(await collect(runDemo(t.d, input())))).toMatchObject({
      reason: "rate_limited",
    });
    expect(t.llm.calls.plan).toBe(0);
    // the reservation made before the slot check is returned
    expect(t.spend.spend.get(monthKey(new Date())) ?? 0).toBeCloseTo(0, 9);
  });
});

describe("monthly budget (REQ-007, SEC-001)", () => {
  it("every run falls back once the monthly counter reaches the cap", async () => {
    const t = live();
    t.spend.spend.set(monthKey(new Date()), config.limits.monthlyUsd);
    for (const ip of ["a", "b", "c"]) {
      const ev = await collect(runDemo(t.d, input({ ipHash: ip })));
      expect(ev).toEqual([
        { type: "fallback", reason: "budget", replayId: "s1" },
      ]);
    }
    expect(t.llm.calls.plan).toBe(0);
  });

  it("starts again in the next month", async () => {
    const t = live();
    t.spend.spend.set("2026-12", config.limits.monthlyUsd);
    const jan = () => new Date("2027-01-02T00:00:00Z");
    expect(
      last(await collect(runDemo({ ...t.d, now: jan }, input())))?.type,
    ).toBe("done");
  });

  it("parallel runs cannot overshoot the cap (atomic reserve)", async () => {
    const t = live();
    const one = worstCaseUsd(
      config,
      Math.max(contexts.projects.length, contexts.skills.length),
      30,
    );
    t.spend.spend.set(
      monthKey(new Date()),
      config.limits.monthlyUsd - one * 2.5,
    ); // room for 2 reservations
    const runs = await Promise.all(
      Array.from({ length: 6 }, (_, i) =>
        collect(
          runDemo(t.d, input({ ipHash: `ip${i}`, prompt: "x".repeat(30) })),
        ),
      ),
    );
    const ok = runs.filter((r) => last(r)?.type === "done").length;
    const budget = runs.filter((r) => last(r)?.type === "fallback").length;
    expect(ok).toBe(2);
    expect(budget).toBe(4);
  });

  it("keeps the full reservation when a run fails mid-stream", async () => {
    const t = live({ llm: fakeLlm({ fail: "write" }) });
    const key = monthKey(new Date());
    await collect(runDemo(t.d, input()));
    expect(t.spend.spend.get(key)!).toBeGreaterThan(0.001);
    expect(t.spend.live()).toBe(0);
  });

  it("settles spend when the client disconnects mid-run", async () => {
    const t = live();
    const ac = new AbortController();
    const gen = runDemo(t.d, input({ signal: ac.signal }));
    await gen.next(); // planner start
    ac.abort();
    await gen.return(undefined);
    expect(t.spend.live()).toBe(0);
  });
});

describe("fallback paths (REQ-026)", () => {
  it("no LLM/API key: streams a fallback, never throws", async () => {
    const ev = await collect(
      runDemo(
        deps({ limiter: memLimiter(5), spend: memSpend().port }),
        input(),
      ),
    );
    expect(ev).toEqual([
      { type: "fallback", reason: "provider_error", replayId: "s1" },
    ]);
  });

  it("no Redis: fails closed with a fallback", async () => {
    const ev = await collect(runDemo(deps({ llm: fakeLlm().llm }), input()));
    expect(last(ev)).toMatchObject({ type: "fallback" });
  });

  it("Redis error: fallback", async () => {
    const t = live();
    t.d.limiter = {
      consume: async () => {
        throw new Error("ECONNREFUSED");
      },
      remaining: async () => 0,
    };
    expect(await collect(runDemo(t.d, input()))).toEqual([
      { type: "fallback", reason: "provider_error", replayId: "s1" },
    ]);
  });

  it("provider error: fallback event carries no provider details", async () => {
    const t = live({ llm: fakeLlm({ fail: "plan" }) });
    const ev = await collect(runDemo(t.d, input()));
    expect(last(ev)).toEqual({
      type: "fallback",
      reason: "provider_error",
      replayId: "s1",
    });
    expect(JSON.stringify(ev)).not.toMatch(/sk-secret|provider down/);
  });

  it("error while streaming the answer ends in a fallback", async () => {
    const t = live({ llm: fakeLlm({ fail: "write" }) });
    expect(last(await collect(runDemo(t.d, input())))).toMatchObject({
      type: "fallback",
      reason: "provider_error",
    });
  });

  it("times out after limits.timeoutMs", async () => {
    const t = live({ llm: fakeLlm({ hang: true }) });
    t.d.config = { ...config, limits: { ...config.limits, timeoutMs: 30 } };
    expect(last(await collect(runDemo(t.d, input())))).toEqual({
      type: "fallback",
      reason: "timeout",
      replayId: "s1",
    });
    expect(t.spend.live()).toBe(0);
  });

  it("picks the replay by suggestion id, else by keyword overlap", async () => {
    const t = live({ limiter: memLimiter(0) });
    expect(
      last(await collect(runDemo(t.d, input({ suggestedId: "s3" })))),
    ).toMatchObject({ replayId: "s3" });
    expect(
      last(
        await collect(
          runDemo(t.d, input({ prompt: "summarise your experience please" })),
        ),
      ),
    ).toMatchObject({ replayId: "s3" });
  });
});
