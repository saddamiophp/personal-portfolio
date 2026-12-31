export const TODO_MARKER = "[[TODO-OWNER]]";

export function findTodoMarkers(
  files: Record<string, string>,
): { file: string; line: number }[] {
  const hits: { file: string; line: number }[] = [];
  for (const [file, text] of Object.entries(files)) {
    text.split("\n").forEach((l, i) => {
      if (l.includes(TODO_MARKER)) hits.push({ file, line: i + 1 });
    });
  }
  return hits;
}
