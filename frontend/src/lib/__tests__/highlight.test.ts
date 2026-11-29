import { describe, expect, it } from "vitest";
import { sentenceLit, sourceLit } from "../highlight";
import type { Hover } from "../highlight";

// Two sentences citing the same passage, as answers often do.
const first = { index: 0, chunks: ["c1"] };
const second = { index: 2, chunks: ["c1", "c2"] };

describe("answer highlight", () => {
  it("lights only the hovered sentence, not others citing the same passage", () => {
    const hover: Hover = { kind: "sentence", ...first };
    expect(sentenceLit(hover, first.index, first.chunks)).toBe(true);
    expect(sentenceLit(hover, second.index, second.chunks)).toBe(false);
  });

  it("lights every source the hovered sentence cites", () => {
    const hover: Hover = { kind: "sentence", ...second };
    expect(sourceLit(hover, "c1")).toBe(true);
    expect(sourceLit(hover, "c2")).toBe(true);
    expect(sourceLit(hover, "c3")).toBe(false);
  });

  it("lights every sentence citing a hovered source, and only that source", () => {
    const hover: Hover = { kind: "source", chunk: "c2" };
    expect(sentenceLit(hover, first.index, first.chunks)).toBe(false);
    expect(sentenceLit(hover, second.index, second.chunks)).toBe(true);
    expect(sourceLit(hover, "c2")).toBe(true);
    expect(sourceLit(hover, "c1")).toBe(false);
  });

  it("lights nothing when the pointer is elsewhere", () => {
    expect(sentenceLit(null, 0, ["c1"])).toBe(false);
    expect(sourceLit(null, "c1")).toBe(false);
  });
});
