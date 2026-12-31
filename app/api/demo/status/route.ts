import { monthKey } from "@/lib/demo/budget";
import { clientIp, hashIp } from "@/lib/demo/ip";
import { createRuntime } from "@/lib/demo/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "no-store, max-age=0" };

/** `{ mode, remainingForYou }`. Always 200; any failure reports replay mode. */
export async function GET(req: Request): Promise<Response> {
  try {
    const rt = createRuntime();
    const { limiter, spend, config } = rt.deps;
    if (!rt.live || !limiter || !spend)
      return Response.json({ mode: "replay", remainingForYou: 0 }, { headers });
    const ipHash = hashIp(clientIp(req.headers), rt.hashSecret);
    const [remaining, exhausted] = await Promise.all([
      limiter.remaining(ipHash),
      spend.exhausted(monthKey(new Date()), config.limits.monthlyUsd),
    ]);
    return Response.json(
      exhausted || remaining === 0
        ? { mode: "replay", remainingForYou: remaining }
        : { mode: "live", remainingForYou: remaining },
      { headers },
    );
  } catch {
    return Response.json({ mode: "replay", remainingForYou: 0 }, { headers });
  }
}
