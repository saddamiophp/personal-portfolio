import { demoEventSchema, type DemoEvent } from "./contract";

/**
 * Incremental SSE parser (client side). Feed decoded text chunks; get validated
 * events back. Handles events split across chunks, CRLF, comments and
 * multi-line `data:`. Malformed or unknown events are dropped.
 */
export function createSseParser() {
  let buffer = "";

  function parseBlock(block: string): DemoEvent | null {
    const data: string[] = [];
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith("data:")) data.push(line.slice(5).replace(/^ /, ""));
    }
    if (!data.length) return null;
    try {
      const parsed = demoEventSchema.safeParse(JSON.parse(data.join("\n")));
      return parsed.success ? parsed.data : null;
    } catch {
      return null;
    }
  }

  return {
    push(chunk: string): DemoEvent[] {
      buffer += chunk;
      const blocks = buffer.split(/\r?\n\r?\n/);
      buffer = blocks.pop() ?? "";
      return blocks.flatMap((b) => {
        const e = parseBlock(b);
        return e ? [e] : [];
      });
    },
    flush(): DemoEvent[] {
      const e = buffer.trim() ? parseBlock(buffer) : null;
      buffer = "";
      return e ? [e] : [];
    },
  };
}
