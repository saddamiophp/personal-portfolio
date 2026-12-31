import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { getContent } from "@/lib/content";
import {
  citedProjectIds,
  createCitationFilter,
  unknownCitations,
} from "@/lib/demo/citations";
import { buildContexts } from "@/lib/demo/context";
import { clientIp, hashIp, normalizeIp } from "@/lib/demo/ip";
import { replaySchema } from "@/lib/demo/replays";
import { parseDemoRequest } from "@/lib/demo/validate";
import { demo } from "@/content/demo";

const URL_ = "https://site.example/api/demo/run";
const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request(URL_, {
    method: "POST",
    headers: {
      origin: "https://site.example",
      host: "site.example",
      "content-type": "application/json",
      ...headers,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

describe("request validation (REQ-024)", () => {
  const max = demo.limits.maxInputChars;
  it("accepts a valid same-origin request and trims the prompt", async () => {
    expect(
      await parseDemoRequest(
        post({ prompt: "  hi  ", suggestedId: "s1" }),
        max,
      ),
    ).toEqual({
      ok: true,
      prompt: "hi",
      suggestedId: "s1",
    });
  });
  it("accepts exactly 300 chars and rejects 301 with a friendly message", async () => {
    expect(
      (await parseDemoRequest(post({ prompt: "a".repeat(300) }), max)).ok,
    ).toBe(true);
    const r = await parseDemoRequest(post({ prompt: "a".repeat(301) }), max);
    expect(r).toMatchObject({
      ok: false,
      rejection: { status: 400, code: "bad_prompt" },
    });
    expect(!r.ok && r.rejection.message).toMatch(/300 characters/);
  });
  it("rejects empty, non-string and malformed bodies", async () => {
    for (const body of [
      { prompt: "" },
      { prompt: "   " },
      { prompt: 5 },
      {},
      "{nope",
      "[]",
    ])
      expect((await parseDemoRequest(post(body), max)).ok).toBe(false);
  });
  it("rejects bad suggestedId values", async () => {
    expect(
      (
        await parseDemoRequest(
          post({ prompt: "x", suggestedId: "../../etc" }),
          max,
        )
      ).ok,
    ).toBe(false);
  });
  it("rejects cross-origin, missing Origin and cross-site fetches", async () => {
    for (const h of <Record<string, string>[]>[
      { origin: "https://evil.example" },
      { origin: "null" },
      { "sec-fetch-site": "cross-site" },
    ]) {
      const r = await parseDemoRequest(post({ prompt: "x" }, h), max);
      expect(r).toMatchObject({ ok: false, rejection: { status: 403 } });
    }
    const noOrigin = new Request(URL_, {
      method: "POST",
      headers: { "content-type": "application/json", host: "site.example" },
      body: JSON.stringify({ prompt: "x" }),
    });
    expect((await parseDemoRequest(noOrigin, max)).ok).toBe(false);
  });
  it("rejects non-JSON content types and oversized bodies", async () => {
    expect(
      await parseDemoRequest(
        post({ prompt: "x" }, { "content-type": "text/plain" }),
        max,
      ),
    ).toMatchObject({
      rejection: { status: 415 },
    });
    expect(
      await parseDemoRequest(
        post(JSON.stringify({ prompt: "x", pad: "a".repeat(5000) })),
        max,
      ),
    ).toMatchObject({
      ok: false,
    });
  });
});

describe("client IP and hashing (SEC-003, REQ-025)", () => {
  it("ignores a spoofed X-Forwarded-For and uses platform headers", () => {
    const h = new Headers({
      "x-forwarded-for": "6.6.6.6",
      "x-real-ip": "203.0.113.9",
    });
    expect(clientIp(h)).toBe("203.0.113.9");
    expect(clientIp(new Headers({ "x-forwarded-for": "6.6.6.6" }))).toBe(
      "unknown",
    );
  });
  it("collapses an IPv6 /64 into one identity", () => {
    const a = normalizeIp("2001:db8:1:2:aaaa:bbbb:cccc:dddd");
    expect(a).toBe(normalizeIp("2001:0db8:0001:0002::1"));
    expect(a).not.toBe(normalizeIp("2001:db8:1:3::1"));
  });
  it("hashes with a key and never exposes the IP", () => {
    const h = hashIp("203.0.113.9", "k".repeat(16));
    expect(h).toMatch(/^[0-9a-f]{32}$/);
    expect(h).not.toContain("203");
    expect(hashIp("203.0.113.9", "z".repeat(16))).not.toBe(h);
  });
});

describe("citations", () => {
  it("streaming filter drops unknown ids even when split across chunks", () => {
    const f = createCitationFilter(["alpha"]);
    const out =
      ["See [proj", "ect:gho", "st] and [project:alpha] ok"]
        .map((c) => f.push(c))
        .join("") + f.flush();
    expect(out).toBe("See  and [project:alpha] ok");
  });
  it("passes ordinary brackets through", () => {
    const f = createCitationFilter([]);
    expect(f.push("a [note] b") + f.flush()).toBe("a [note] b");
  });
  it("helpers extract and compare ids", () => {
    expect(citedProjectIds("x [project:a] [project:b-2]")).toEqual([
      "a",
      "b-2",
    ]);
    expect(unknownCitations("[project:a][project:z]", ["a"])).toEqual(["z"]);
  });
});

describe("recorded replays (REQ-007)", () => {
  const content = getContent();
  const ids = buildContexts(content).projectIds;
  const replays = demo.suggestedPrompts.map((_, i) =>
    replaySchema.parse(
      JSON.parse(
        readFileSync(join("public", "replays", `s${i + 1}.json`), "utf8"),
      ),
    ),
  );

  it("exist for every suggested prompt and are listed in content/demo.ts", () => {
    expect(replays).toHaveLength(demo.suggestedPrompts.length);
    replays.forEach((r, i) => {
      expect(r.prompt).toBe(demo.suggestedPrompts[i]);
      expect(demo.replayFiles).toContain(`replays/${r.id}.json`);
      expect(r.events.at(-1)?.type).toBe("done");
    });
  });
  it("cite only projects that exist in the content files", () => {
    for (const r of replays) {
      const text = r.events
        .map((e) => (e.type === "token" ? e.text : ""))
        .join("");
      expect(unknownCitations(text, ids)).toEqual([]);
    }
  });
  it("contain no unresolved placeholders", () => {
    for (const r of replays)
      expect(JSON.stringify(r)).not.toContain("TODO-OWNER");
  });
});

describe("secrets and data (REQ-024, REQ-025)", () => {
  const walk = (d: string): string[] =>
    readdirSync(d).flatMap((n) => {
      const p = join(d, n);
      return statSync(p).isDirectory() ? walk(p) : [p];
    });
  it("client code never references server secrets or demo server modules", () => {
    for (const f of [...walk("components"), "app/page.tsx", "app/layout.tsx"]) {
      const src = readFileSync(f, "utf8");
      expect(src, f).not.toMatch(
        /ANTHROPIC_API_KEY|UPSTASH_|lib\/demo\/(server|llm|redis)|lib\/env/,
      );
    }
  });
  it("server modules that hold secrets are marked server-only", () => {
    for (const f of ["lib/demo/server.ts", "lib/demo/llm.ts", "lib/env.ts"])
      expect(readFileSync(f, "utf8")).toContain('import "server-only"');
  });
  it("redis keys are limited to hashed rl:* keys and aggregate counters", () => {
    const src = readFileSync("lib/demo/redis.ts", "utf8");
    const keys = [
      ...src.matchAll(/`(demo:[^`]*)`|"(demo:[^"]*)"|prefix: "([^"]*)"/g),
    ].map((m) => m[1] ?? m[2] ?? m[3]);
    for (const k of keys)
      expect(k).toMatch(/^(rl:(10m|1d)|demo:(spend|day|live))/);
  });
});
