/** The writer cites projects as [project:<id>]. Anything not in the content files is dropped. */
const CITE = /\[project:([a-z0-9-]+)\]/gi;

export function citedProjectIds(text: string): string[] {
  return [...text.matchAll(CITE)].map((m) => m[1]);
}

export function unknownCitations(text: string, knownIds: string[]): string[] {
  const known = new Set(knownIds);
  return citedProjectIds(text).filter((id) => !known.has(id));
}

/**
 * Streaming filter: passes text through, but holds back a possible "[project:..."
 * marker until it closes, then drops it if the id is unknown.
 */
export function createCitationFilter(knownIds: string[]) {
  const known = new Set(knownIds);
  let held = "";
  const MAX_HOLD = 48;
  const settle = (s: string) =>
    s.replace(CITE, (m, id: string) => (known.has(id) ? m : ""));
  return {
    push(chunk: string): string {
      const s = held + chunk;
      const open = s.lastIndexOf("[");
      if (
        open !== -1 &&
        !s.includes("]", open) &&
        s.length - open <= MAX_HOLD
      ) {
        held = s.slice(open);
        return settle(s.slice(0, open));
      }
      held = "";
      return settle(s);
    },
    flush(): string {
      const rest = held;
      held = "";
      return settle(rest);
    },
  };
}
