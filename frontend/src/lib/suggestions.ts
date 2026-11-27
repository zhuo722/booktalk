/**
 * The three questions a newly opened book offers, in the book's own language
 * and naming one of its own chapters. "What is Chapter 1 about?" on a
 * Chinese book — whose first chapter is often a preface — invited exactly
 * the question the book answers worst.
 */

const CJK = /[㐀-鿿豈-﫿]/;

/** Front matter: a question about it is a question about nothing. */
const FRONT_MATTER =
  /^(自序|序|序言|小引|引言|前言|题记|目录|preface|foreword|introduction|contents|prologue)\b|^(自序|序|小引|前言|引言)/i;

export function isChineseBook(title: string, chapterTitles: string[]): boolean {
  const sample = [title, ...chapterTitles.slice(0, 6)].join("");
  const cjk = [...sample].filter((c) => CJK.test(c)).length;
  return cjk > 0 && cjk >= sample.replace(/\s/g, "").length * 0.3;
}

/** The first chapter that is the book proper, not its front matter. */
export function firstRealChapter(chapterTitles: string[]): string | null {
  const real = chapterTitles.find((t) => !FRONT_MATTER.test(t.trim()));
  return (real ?? chapterTitles[0] ?? null)?.trim() || null;
}

const SMALL_WORDS = new Set([
  "a", "an", "and", "as", "at", "but", "by", "for", "in", "of", "on", "or",
  "the", "to", "with",
]);

/**
 * A chapter title as it reads in a sentence: without its "CHAPTER IV."
 * numbering, and out of the all-caps some editions set headings in.
 */
export function speakableChapter(title: string): string {
  const bare = title.replace(/^chapter\s+[ivxlcdm\d]+\.?\s*/i, "").trim() || title.trim();
  if (bare !== bare.toUpperCase() || !/[A-Z]/.test(bare)) return bare;
  return bare
    .toLowerCase()
    .split(" ")
    .map((w, i) =>
      i > 0 && SMALL_WORDS.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1),
    )
    .join(" ");
}

export function suggestionsFor(title: string, chapterTitles: string[]): string[] {
  const first = firstRealChapter(chapterTitles);
  const chapter = first ? speakableChapter(first) : null;
  if (isChineseBook(title, chapterTitles)) {
    return [
      chapter ? `「${chapter}」讲了什么？` : "第一章讲了什么？",
      "用几句话概括整本书。",
      "书里最重要的人物有哪些？",
    ];
  }
  return [
    chapter ? `What happens in “${chapter}”?` : "What is Chapter 1 about?",
    "Summarize the whole book in a few sentences.",
    "Who are the main characters, and how do they change?",
  ];
}
