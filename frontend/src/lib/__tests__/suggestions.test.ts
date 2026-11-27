import { describe, expect, it } from "vitest";
import {
  firstRealChapter,
  isChineseBook,
  speakableChapter,
  suggestionsFor,
} from "../suggestions";

describe("suggestionsFor", () => {
  it("asks a Chinese book in Chinese, about its first real chapter", () => {
    const qs = suggestionsFor("呐喊", ["自序", "狂人日记", "孔乙己"]);
    expect(qs[0]).toBe("「狂人日记」讲了什么？");
    expect(qs).toHaveLength(3);
    expect(qs.every((q) => /[一-鿿]/.test(q))).toBe(true);
  });

  it("skips front matter in English too", () => {
    expect(
      firstRealChapter(["Preface", "CHAPTER I. Down the Rabbit-Hole"]),
    ).toBe("CHAPTER I. Down the Rabbit-Hole");
    expect(suggestionsFor("Alice", ["Down the Rabbit-Hole"])[0]).toBe(
      "What happens in “Down the Rabbit-Hole”?",
    );
  });

  it("falls back to chapter one when the book has no chapters", () => {
    expect(suggestionsFor("Notes", [])[0]).toBe("What is Chapter 1 about?");
    expect(suggestionsFor("笔记", [])[0]).toBe("第一章讲了什么？");
  });

  it("treats a mostly-Latin book with one CJK word as English", () => {
    expect(isChineseBook("A Guide to 茶", ["Leaves", "Water", "Time"])).toBe(
      false,
    );
  });

  it("speaks chapter titles without numbering or shouting", () => {
    expect(speakableChapter("CHAPTER I. Down the Rabbit-Hole")).toBe(
      "Down the Rabbit-Hole",
    );
    expect(speakableChapter("STORY OF THE DOOR")).toBe("Story of the Door");
    expect(speakableChapter("DR. JEKYLL WAS QUITE AT EASE")).toBe(
      "Dr. Jekyll Was Quite at Ease",
    );
    expect(speakableChapter("狂人日记")).toBe("狂人日记");
  });
});
