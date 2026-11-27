import { describe, expect, it } from "vitest";
import { languageOf, speakableSentences } from "../localVoice";

describe("local voice", () => {
  it("splits Chinese and English answers into sentences, keeping the marks", () => {
    expect(speakableSentences("孔乙己是个读书人。他很穷！真的吗？")).toEqual([
      "孔乙己是个读书人。",
      "他很穷！",
      "真的吗？",
    ]);
    expect(speakableSentences("Alice follows the Rabbit. Then she falls!")).toEqual([
      "Alice follows the Rabbit.",
      "Then she falls!",
    ]);
  });

  it("drops fragments with nothing to say", () => {
    expect(speakableSentences("……。 ")).toEqual([]);
  });

  it("picks the language from the answer itself", () => {
    expect(languageOf("沈复和芸是夫妻。")).toBe("zh-CN");
    expect(languageOf("The White Rabbit, 白兔.")).toBe("en-US");
  });
});
