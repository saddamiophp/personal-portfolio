import { z } from "zod";

export const MAX_BODY_BYTES = 2048;

export function requestSchema(maxChars: number) {
  return z.object({
    prompt: z
      .string()
      .transform((s) => s.trim())
      .pipe(z.string().min(1).max(maxChars)),
    suggestedId: z
      .string()
      .regex(/^s\d{1,2}$/)
      .optional(),
  });
}

export type RejectCode =
  "bad_origin" | "bad_content_type" | "bad_body" | "bad_prompt";

export type Rejection = { status: number; code: RejectCode; message: string };

const MESSAGES: Record<RejectCode, [number, string]> = {
  bad_origin: [403, "This demo can only be used from the portfolio site."],
  bad_content_type: [415, "Please send the question as JSON."],
  bad_body: [400, "That request could not be read. Please try again."],
  bad_prompt: [400, ""],
};

function reject(code: RejectCode, message?: string): Rejection {
  const [status, text] = MESSAGES[code];
  return { status, code, message: message ?? text };
}

/** Same-origin check. Browsers always send Origin on cross-origin and on same-origin POST. */
export function isSameOrigin(headers: Headers, requestUrl: string): boolean {
  const origin = headers.get("origin");
  if (!origin) return false;
  const site = headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return false;
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return false;
  }
  const host =
    headers.get("x-forwarded-host") ??
    headers.get("host") ??
    new URL(requestUrl).host;
  return originHost === host;
}

/**
 * Validates origin, content type, size and body. Pure: callers must run this
 * before any rate-limit or LLM work, and never call the LLM on a rejection.
 */
export async function parseDemoRequest(
  req: Request,
  maxChars: number,
): Promise<
  | { ok: true; prompt: string; suggestedId?: string }
  | { ok: false; rejection: Rejection }
> {
  if (!isSameOrigin(req.headers, req.url))
    return { ok: false, rejection: reject("bad_origin") };
  if (!(req.headers.get("content-type") ?? "").startsWith("application/json"))
    return { ok: false, rejection: reject("bad_content_type") };
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY_BYTES)
    return { ok: false, rejection: reject("bad_body") };
  let raw: string;
  try {
    raw = await req.text();
  } catch {
    return { ok: false, rejection: reject("bad_body") };
  }
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES)
    return { ok: false, rejection: reject("bad_body") };
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: false, rejection: reject("bad_body") };
  }
  const parsed = requestSchema(maxChars).safeParse(json);
  if (!parsed.success) {
    const tooLong = parsed.error.issues.some((i) => i.code === "too_big");
    return {
      ok: false,
      rejection: reject(
        "bad_prompt",
        tooLong
          ? `Please keep your question to ${maxChars} characters or fewer.`
          : "Please type a question or pick one of the suggestions.",
      ),
    };
  }
  return { ok: true, ...parsed.data };
}
