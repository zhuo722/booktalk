import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Dialog } from "radix-ui";
import { getChapterText } from "../lib/api";
import type { ChapterText, TocChapter } from "../lib/types";
import { languageOf } from "../lib/localVoice";
import { verseLines } from "../lib/verse";
import { IconArrowLeft, IconArrowRight, IconClose, IconRetry } from "./Icons";

interface ChapterReaderProps {
  open: boolean;
  onClose: () => void;
  bookId: string;
  bookTitle: string;
  chapters: TocChapter[];
  /** Position in `chapters` of the chapter being read. */
  index: number;
  onIndex: (index: number) => void;
  /** A cited chunk to mark and scroll to, when the reader came from a citation. */
  highlight: string | null;
  /** Where focus goes back to on close: the control that opened the sheet. */
  returnFocus: () => void;
}

type Load =
  | { state: "loading" }
  | { state: "error"; message: string }
  | { state: "ready"; chapter: ChapterText };

/** Project Gutenberg marks italics as _word_; print them as italics. */
function inline(text: string): ReactNode[] {
  return text.split(/(_[^_\n]+_)/g).map((part, i) =>
    part.length > 2 && part.startsWith("_") && part.endsWith("_") ? (
      <em key={i}>{part.slice(1, -1)}</em>
    ) : (
      part
    ),
  );
}

function pageRange(start: number | null, end: number | null): string | null {
  if (start == null) return null;
  return end == null || start === end ? `p. ${start}` : `pp. ${start}–${end}`;
}

/**
 * A chapter read through, start to finish. The page in the book shows the
 * chapter's opening; this is the rest of it — the same text the answers cite,
 * so a citation can turn straight to its passage here and mark it. A sheet
 * over the reader rather than a new screen: closing it leaves the book open
 * at the chapter that was last read.
 */
export function ChapterReader({
  open,
  onClose,
  bookId,
  bookTitle,
  chapters,
  index,
  onIndex,
  highlight,
  returnFocus,
}: ChapterReaderProps) {
  const toc = chapters[index];
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [attempt, setAttempt] = useState(0);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const barRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open || !toc) return;
    let live = true;
    setLoad({ state: "loading" });
    getChapterText(bookId, toc.idx).then(
      (chapter) => {
        if (!live) return;
        setLoad({ state: "ready", chapter });
        // The next chapter is the likeliest next read: fetch it now, quietly.
        const next = chapters[index + 1];
        if (next) getChapterText(bookId, next.idx).catch(() => undefined);
      },
      (err: unknown) => {
        if (live) {
          setLoad({
            state: "error",
            message: err instanceof Error ? err.message : "The chapter could not be loaded.",
          });
        }
      },
    );
    return () => {
      live = false;
    };
  }, [open, bookId, toc, index, chapters, attempt]);

  const progress = useCallback(() => {
    const el = scrollRef.current;
    const bar = barRef.current;
    if (!el || !bar) return;
    const span = el.scrollHeight - el.clientHeight;
    bar.style.transform = `scaleX(${span > 0 ? Math.min(1, el.scrollTop / span) : 1})`;
  }, []);

  // A new chapter starts at its top — or at the cited passage, when there is
  // one in it.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el || load.state !== "ready") return;
    const mark = highlight
      ? el.querySelector<HTMLElement>(`[data-chunk="${CSS.escape(highlight)}"]`)
      : null;
    if (mark) {
      const top = mark.offsetTop - el.clientHeight * 0.3;
      el.scrollTop = Math.max(0, top);
    } else {
      el.scrollTop = 0;
    }
    // Turning the chapter from its last line leaves focus on a button that
    // was just replaced; reading resumes in the text instead.
    if (el.contains(document.activeElement) && document.activeElement !== el) {
      el.focus({ preventScroll: true });
    }
    progress();
  }, [load, highlight, progress]);

  if (!toc) return null;

  const prev = chapters[index - 1];
  const next = chapters[index + 1];
  const chapter = load.state === "ready" ? load.chapter : null;
  const lang = languageOf(
    `${toc.title} ${chapter?.paragraphs[0]?.runs.map((r) => r.text).join(" ") ?? ""}`,
  );
  const pages = pageRange(toc.page_start, toc.page_end);

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="reading__scrim" />
        <Dialog.Content
          className="reading"
          aria-describedby={undefined}
          // Keyboard reading starts in the text: arrows and space scroll it.
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            scrollRef.current?.focus({ preventScroll: true });
          }}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            returnFocus();
          }}
        >
          <header className="reading__head">
            <p className="reading__crumb">
              <span className="reading__book">{bookTitle}</span>
              <span>
                Chapter {toc.idx}
                {pages && ` · ${pages}`}
              </span>
            </p>
            <Dialog.Title className="reading__title" lang={lang}>
              {toc.title}
            </Dialog.Title>
            <Dialog.Close asChild>
              <button type="button" className="icon-btn reading__close" aria-label="Close the chapter">
                <IconClose size={18} />
              </button>
            </Dialog.Close>
            <span className="reading__progress" aria-hidden="true">
              <span ref={barRef} />
            </span>
          </header>

          <div
            className="reading__scroll"
            ref={scrollRef}
            tabIndex={0}
            onScroll={progress}
            aria-label={`${toc.title}, full text`}
          >
            {load.state === "loading" && (
              <div className="reading__text reading__text--loading" aria-hidden="true">
                {[96, 100, 88, 100, 72, 100, 94, 60].map((w, i) => (
                  <span key={i} className="reading__ghost" style={{ width: `${w}%` }} />
                ))}
              </div>
            )}
            {load.state === "loading" && (
              <p className="sr-only" role="status">
                Loading the chapter.
              </p>
            )}

            {load.state === "error" && (
              <div className="reading__text reading__error" role="alert">
                <p>{load.message}</p>
                <button type="button" className="btn btn--quiet" onClick={() => setAttempt((n) => n + 1)}>
                  <IconRetry size={15} />
                  Try again
                </button>
              </div>
            )}

            {chapter && (
              <article className="reading__text" lang={lang} key={chapter.idx}>
                {chapter.paragraphs.length === 0 ? (
                  <p className="reading__empty">This chapter has no indexed text.</p>
                ) : (
                  chapter.paragraphs.map((p, i) =>
                    p.heading ? (
                      <h3 key={i} className="reading__section">
                        {p.runs.map((r) => r.text).join(" ")}
                      </h3>
                    ) : (
                      <p key={i} className={p.verse ? "reading__verse" : undefined}>
                        {p.runs.map((r, j) => {
                          const spacer =
                            j > 0 && !p.verse && lang !== "zh-CN" ? " " : "";
                          // Verse: one block per line, so each can hang its
                          // overrun on a narrow screen.
                          const body = p.verse
                            ? verseLines(r.text).map((line, k) => (
                                <span key={k} className="reading__line">
                                  {inline(line)}
                                </span>
                              ))
                            : inline(r.text);
                          return r.chunk_id === highlight ? (
                            <mark key={j} className="reading__cited" data-chunk={r.chunk_id}>
                              {spacer}
                              {body}
                            </mark>
                          ) : (
                            <span key={j}>
                              {spacer}
                              {body}
                            </span>
                          );
                        })}
                      </p>
                    ),
                  )
                )}
              </article>
            )}

            {(prev || next) && load.state !== "loading" && (
              <nav className="reading__turn" aria-label="Other chapters">
                {prev ? (
                  <button type="button" className="reading__step" onClick={() => onIndex(index - 1)}>
                    <span className="reading__step-dir">
                      <IconArrowLeft size={14} /> Previous
                    </span>
                    <span className="reading__step-title">{prev.title}</span>
                  </button>
                ) : (
                  <span />
                )}
                {next && (
                  <button
                    type="button"
                    className="reading__step reading__step--next"
                    onClick={() => onIndex(index + 1)}
                  >
                    <span className="reading__step-dir">
                      Next <IconArrowRight size={14} />
                    </span>
                    <span className="reading__step-title">{next.title}</span>
                  </button>
                )}
              </nav>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
