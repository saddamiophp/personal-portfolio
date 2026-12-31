import { clientIp, hashIp } from "@/lib/demo/ip";
import { pickReplayId } from "@/lib/demo/replays";
import { runDemo } from "@/lib/demo/run";
import { createRuntime } from "@/lib/demo/server";
import { fallbackStream, SSE_HEADERS, toSseStream } from "@/lib/demo/sse";
import { parseDemoRequest } from "@/lib/demo/validate";
import { getContent } from "@/lib/content";

export const runtime = "nodejs";
export const maxDuration = 30;
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(req: Request): Promise<Response> {
  let config;
  try {
    config = getContent().demo;
  } catch {
    // Content is validated at build time; if this ever fails, still stream a replay.
    return new Response(fallbackStream("provider_error", "s1"), {
      headers: SSE_HEADERS,
    });
  }

  // Invalid or cross-origin requests are refused before any limiter or LLM work.
  const parsed = await parseDemoRequest(req, config.limits.maxInputChars);
  if (!parsed.ok) {
    const { status, code, message } = parsed.rejection;
    return Response.json(
      { error: { code, message } },
      { status, headers: NO_STORE },
    );
  }

  const replayId = pickReplayId(
    config.suggestedPrompts,
    parsed.prompt,
    parsed.suggestedId,
  );
  try {
    const rt = createRuntime();
    const ipHash = hashIp(clientIp(req.headers), rt.hashSecret);
    const events = runDemo(rt.deps, {
      prompt: parsed.prompt,
      suggestedId: parsed.suggestedId,
      ipHash,
      signal: req.signal,
    });
    return new Response(toSseStream(events, replayId), {
      headers: SSE_HEADERS,
    });
  } catch {
    // Bad env, SDK init failure, etc.: the visitor still gets a renderable stream.
    return new Response(fallbackStream("provider_error", replayId), {
      headers: SSE_HEADERS,
    });
  }
}

// Other methods get a plain 405 (not part of the SSE contract).
export function GET(): Response {
  return Response.json(
    { error: { code: "method", message: "Use POST." } },
    { status: 405, headers: { ...NO_STORE, Allow: "POST" } },
  );
}
