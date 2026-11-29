import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Popover } from "radix-ui";
import type { BookSummary, TocResponse } from "../lib/types";
import { HeroPanel } from "./Hero";
import { ShelfAddRow, ShelfBook, ShelfGhostRow, metaLine } from "./ShelfBook";
import { IconArrowRight, IconHelp, IconMark } from "./Icons";
import { isCjk, jacketFor, mixTheme, themeOf } from "./cover";
import type { RoomTheme } from "./cover";
import { applyRoom } from "../lib/theme";

/** The room when no book is in front: paper and ink. */
const PAPER: RoomTheme = { ground: "#f2efe7", accent: "#1d1b18", accentInk: "#fbf8f1" };

interface ShelfProps {
  books: BookSummary[];
  loaded: boolean;
  tocs: Record<string, TocResponse>;
  onOpen: (bookId: string, from: DOMRect | null) => void;
  /** The book coming home from the reader — with the cover's rect there when
   * the shelf flies it back by hand, without one inside a view transition. */
  returnFlight: { bookId: string; rect: DOMRect | null } | null;
  onReturned: () => void;
  /** Where the shelf was scrolled to when it was left. */
  initialScroll: number;
  onUpload: (file: File) => void;
  onRemove: (bookId: string) => void;
  maxUploadMb: number;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** What the app does, and the one thing about it people ask first. */
function ShelfHelp() {
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button type="button" className="shelf-help" aria-label="About BookTalk">
          <IconHelp size={17} />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className="popover"
          side="bottom"
          align="end"
          sideOffset={10}
          collisionPadding={12}
        >
          <h2 className="popover__title">About BookTalk</h2>
          <p>
            Drop in a PDF. BookTalk maps its chapters, indexes every passage,
            and then answers your spoken questions aloud, citing the pages it
            drew from.
          </p>
          <p>
            An answer comes from the open book and nothing else — no outside
            sources, no general knowledge filling the gaps.
          </p>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * The landing screen, after a press catalogue: a row of titles across the
 * top that slides with the scroll, then one scene per book — the book
 * standing in a wash of its own cloth, turning from spine-out to cover as it
 * reaches the middle — and a bar along the bottom naming the book in view.
 * Scroll is ordinary document scroll inside .shelf; every pose is a pure
 * function of it, written to CSS variables once per frame.
 */
export function Shelf({
  books,
  loaded,
  tocs,
  onOpen,
  returnFlight,
  onReturned,
  initialScroll,
  onUpload,
  onRemove,
  maxUploadMb,
}: ShelfProps) {
  const scrollRef = useRef<HTMLElement | null>(null);
  const scrollRestored = useRef(false);
  // The returning book's layout effect runs before this element's ref is
  // attached (children commit first), so the node is looked up in the DOM
  // when the ref is not there yet — and the restore only counts as done once
  // it has actually been applied to an element.
  const restoreScroll = useCallback(() => {
    if (scrollRestored.current) return;
    const el =
      scrollRef.current ?? document.querySelector<HTMLElement>("main.shelf");
    if (!el) return;
    scrollRestored.current = true;
    if (initialScroll > 0) el.scrollTop = initialScroll;
  }, [initialScroll]);

  const attachScroll = (el: HTMLElement | null) => {
    scrollRef.current = el;
    restoreScroll();
  };
  const rowRefs = useRef<(HTMLLIElement | null)[]>([]);
  const trackRef = useRef<HTMLDivElement>(null);
  const titleRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const activeRef = useRef(0);
  // Each book's room, in shelf order: the page takes on the colour of the
  // book in front and glides to the next one's as the shelf scrolls.
  const rooms = useMemo(
    () => books.map((b, i) => themeOf(jacketFor(b.title, i))),
    [books],
  );

  // One frame of the procession: pose every row, slide the title track,
  // tint the room, and report which book is in front.
  useLayoutEffect(() => {
    const port = scrollRef.current;
    rowRefs.current.length = books.length;
    titleRefs.current.length = books.length;
    if (books.length === 0) applyRoom(PAPER);
    if (!port || books.length === 0) return;
    const still = prefersReducedMotion();

    let frame = 0;
    const measure = () => {
      frame = 0;
      const box = port.getBoundingClientRect();
      const mid = box.top + box.height * 0.5;
      const reach = box.height * 0.7;
      const centers: number[] = [];
      rowRefs.current.forEach((row) => {
        if (!row) return;
        const r = row.getBoundingClientRect();
        centers.push(r.top + r.height / 2);
      });
      if (centers.length === 0) return;

      rowRefs.current.forEach((row, i) => {
        if (!row) return;
        const p = clamp((centers[i] - mid) / reach, -1.25, 1.25);
        const a = Math.abs(p);
        // Spine-out at the edges, cover turned toward the reader in the
        // middle; arriving from below it leans back, leaving it tips forward.
        const ry = still ? 24 : 24 + a * 48;
        const rx = still ? 6 : 6 + p * 12;
        const rz = still ? 0 : -p * 6;
        const s = still ? 1 : 1 - a * 0.1;
        row.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
        row.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
        row.style.setProperty("--rz", `${rz.toFixed(2)}deg`);
        row.style.setProperty("--s", s.toFixed(3));
        row.style.setProperty("--near", (1 - Math.min(1, a)).toFixed(3));
      });

      // Fractional position along the shelf, for a track that glides rather
      // than snapping title to title.
      let best = 0;
      centers.forEach((c, i) => {
        if (Math.abs(c - mid) < Math.abs(centers[best] - mid)) best = i;
      });
      // Between the nearest row and its neighbour on the far side of the
      // middle: frac moves by exactly 1 per row spacing scrolled.
      const next = centers[best] < mid ? best + 1 : best - 1;
      let frac = best;
      if (next >= 0 && next < centers.length) {
        const span = Math.abs(centers[next] - centers[best]) || 1;
        frac = clamp(best + (mid - centers[best]) / span, 0, centers.length - 1);
      }

      {
        const lo = Math.floor(frac);
        const hi = Math.min(rooms.length - 1, lo + 1);
        if (rooms[lo] && rooms[hi]) applyRoom(mixTheme(rooms[lo], rooms[hi], frac - lo));
      }

      const track = trackRef.current;
      if (track) {
        const lo = Math.floor(frac);
        const hi = Math.min(centers.length - 1, lo + 1);
        const t = frac - lo;
        const centerOf = (i: number) => {
          const el = titleRefs.current[i];
          return el ? el.offsetLeft + el.offsetWidth / 2 : 0;
        };
        const x = centerOf(lo) * (1 - t) + centerOf(hi) * t;
        track.style.transform = `translate3d(${(track.parentElement?.clientWidth ?? 0) / 2 - x}px,0,0)`;
        titleRefs.current.forEach((el, i) => {
          if (!el) return;
          const d = Math.min(1, Math.abs(i - frac));
          el.style.setProperty("--d", d.toFixed(3));
        });
      }

      if (best !== activeRef.current) {
        activeRef.current = best;
        setActiveIndex(best);
      }
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };

    measure();
    port.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    // Web fonts change the titles' widths after the first measurement.
    document.fonts?.ready.then(schedule).catch(() => undefined);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      port.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [books.length, books, rooms]);

  const goTo = useCallback((index: number) => {
    rowRefs.current[index]?.scrollIntoView({
      behavior: prefersReducedMotion() ? "auto" : "smooth",
      block: "center",
    });
  }, []);

  const current = books[Math.min(activeIndex, books.length - 1)];
  const openCurrent = () => {
    const row = rowRefs.current[activeIndex];
    row?.querySelector<HTMLButtonElement>(".shelf-book")?.click();
  };

  const hasBooks = loaded && books.length > 0;

  return (
    <main
      className={[
        "shelf",
        returnFlight && "shelf--returning",
        hasBooks && "shelf--catalogue",
      ]
        .filter(Boolean)
        .join(" ")}
      ref={attachScroll}
    >
      <a className="skip-link" href="#shelf-stack">
        Skip to the books
      </a>

      <header className="shelf__head">
        <div className="brand brand--static">
          <span className="brand__mark" aria-hidden="true">
            <IconMark size={26} />
          </span>
          <span className="brand__words">
            <h1 className="brand__name">BookTalk</h1>
            <p className="brand__tagline">Ask your books out loud</p>
          </span>
        </div>
        <div className="shelf__tools">
          {hasBooks && (
            <p className="shelf__count">
              {books.length} {books.length === 1 ? "book" : "books"} on the shelf
            </p>
          )}
          <ShelfHelp />
        </div>
      </header>

      {hasBooks && (
        <nav className="shelf-titles" aria-label="Books on the shelf">
          <div className="shelf-titles__track" ref={trackRef}>
            {books.map((b, i) => (
              <button
                key={b.book_id}
                type="button"
                className={[
                  "shelf-titles__item",
                  isCjk(b.title) && "shelf-titles__item--cjk",
                ]
                  .filter(Boolean)
                  .join(" ")}
                aria-current={i === activeIndex ? "true" : undefined}
                ref={(el) => {
                  titleRefs.current[i] = el;
                }}
                onClick={() => goTo(i)}
                // Tabbing along the titles walks the shelf with them, so the
                // focused title is always the one the track has centred.
                onFocus={(e) => {
                  if (e.currentTarget.matches(":focus-visible")) goTo(i);
                }}
              >
                {b.title}
              </button>
            ))}
          </div>
        </nav>
      )}

      {!loaded ? (
        <>
          <ul className="shelf__stack" id="shelf-stack" tabIndex={-1}>
            <ShelfGhostRow />
          </ul>
          <p className="sr-only" role="status">
            Opening your shelf.
          </p>
        </>
      ) : books.length === 0 ? (
        <div className="shelf__empty" id="shelf-stack" tabIndex={-1}>
          <HeroPanel onUpload={onUpload} maxMb={maxUploadMb} />
        </div>
      ) : (
        <ul className="shelf__stack" id="shelf-stack" tabIndex={-1}>
          {books.map((book: BookSummary, i: number) => (
            <ShelfBook
              key={book.book_id}
              book={book}
              chapterCount={tocs[book.book_id]?.chapters.length ?? null}
              index={i}
              returnFrom={
                returnFlight?.bookId === book.book_id ? returnFlight.rect : null
              }
              returning={returnFlight?.bookId === book.book_id}
              onBeforeMeasure={restoreScroll}
              onReturned={onReturned}
              onOpen={(from) => onOpen(book.book_id, from)}
              onRemove={() => onRemove(book.book_id)}
              rowRef={(el) => {
                rowRefs.current[i] = el;
              }}
            />
          ))}
          <ShelfAddRow onUpload={onUpload} maxMb={maxUploadMb} />
        </ul>
      )}

      {hasBooks && current && (
        <footer className="shelf-bar">
          <p className="shelf-bar__now" aria-live="polite">
            <span className="shelf-bar__index">
              {String(activeIndex + 1).padStart(2, "0")}
              <span> / {String(books.length).padStart(2, "0")}</span>
            </span>
            <span className="shelf-bar__title">{current.title}</span>
            {current.author && (
              <span className="shelf-bar__author">{current.author}</span>
            )}
            <span className="shelf-bar__meta">
              {metaLine(current, tocs[current.book_id]?.chapters.length ?? null)}
            </span>
          </p>
          <button type="button" className="shelf-bar__open" onClick={openCurrent}>
            Open and ask
            <IconArrowRight size={15} />
          </button>
        </footer>
      )}
    </main>
  );
}
