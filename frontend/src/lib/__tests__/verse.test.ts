import { describe, expect, it } from "vitest";
import { verseLines } from "../verse";

describe("verseLines", () => {
  it("splits a stanza into its lines", () => {
    expect(verseLines("How doth the little crocodile\nImprove his shining tail,")).toEqual([
      "How doth the little crocodile",
      "Improve his shining tail,",
    ]);
  });

  it("closes an italic span at a line break and reopens it", () => {
    expect(
      verseLines("_Alice’s Right Foot, Esq._ (_with\nAlice’s love_)."),
    ).toEqual(["_Alice’s Right Foot, Esq._ (_with_", "_Alice’s love_)."]);
  });

  it("leaves balanced lines alone", () => {
    expect(verseLines("a _very_ odd\nthing")).toEqual(["a _very_ odd", "thing"]);
  });
});
