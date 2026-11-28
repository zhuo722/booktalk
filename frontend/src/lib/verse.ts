/**
 * The lines of a stanza, ready to render one by one.
 *
 * Project Gutenberg marks italics as _word_, and a span can run over a line
 * break ("(_with" / "Alice’s love_)."). Rendered line by line, each half
 * would print a stray underscore; instead the span is closed at the end of
 * one line and reopened at the start of the next.
 */
export function verseLines(text: string): string[] {
  let carry = false; // an italic span is still open from the line before
  return text.split("\n").map((raw) => {
    let line = carry ? `_${raw}` : raw;
    carry = (line.match(/_/g) ?? []).length % 2 === 1;
    if (carry) line += "_";
    return line;
  });
}
