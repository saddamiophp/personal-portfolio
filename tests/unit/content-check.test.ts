import { describe, expect, it } from "vitest";
import { findTodoMarkers } from "@/lib/content-check";

describe("findTodoMarkers", () => {
  it("finds placeholders with line numbers", () => {
    expect(
      findTodoMarkers({ "a.ts": "ok\nname: [[TODO-OWNER]]", "b.ts": "fine" }),
    ).toEqual([{ file: "a.ts", line: 2 }]);
  });
});
