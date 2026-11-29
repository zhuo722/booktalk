import { useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { DragEvent, PointerEvent as ReactPointerEvent } from "react";
import type { BookSummary } from "../lib/types";
import { isIngesting } from "../hooks/useLibrary";
import { STAGE_LABELS } from "./stages";
import { Book3D, Motif, jacketStyle, useJacket } from "./BookCover";
import { IconCheck, IconClose, IconPlus, IconTrash } from "./Icons";
import { Tip } from "./Tip";
import { canCross } from "../lib/viewTransition";

/**
 * One scene on the shelf: a wash of the book's own cloth with its motif drawn
 * large and faint behind it, and the book standing in the middle as a closed
 * hardback. The shelf drives its pose from the scroll position (spine-out
 * when it arrives, turning to show its cover as it reaches the middle);
 * the pointer adds a lean toward the hand; a click turns it to face you,
 * lifts it off the shelf, and hands the closed volume to the reader.
 */

export function metaLine(book: BookSummary, chapterCount: number | null): string {
  if (isIngesting(book.status)) {
    const label = STAGE_LABELS[book.status] ?? book.status;
    return `${label} ${Math.round(book.progress * 100)}%`;
  }
  if (book.status === "failed") return "Not indexed";
  return chapterCount !== null
    ? `${chapterCount} ch · ${book.pages} pp`
    : `${book.pages} pp`;
}

const OPEN_MS = 300;

function reducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

interface ShelfBookProps {
  book: BookSummary;
  index: number;
  /** Where this book's cover was in the reader, when the shelf flies it back
   * by hand (no view transition). */
  returnFrom: DOMRect | null;
  /** This is the book coming home from the reader: inside a view transition
   * its front board is the object the browser carries back. */
  returning?: boolean;
  onReturned: () => void;
  /** Put the shelf back where it was left, before this row is measured. */
  onBeforeMeasure: () => void;
  chapterCount: number | null;
  /** Opens the book, handing over the rect of its cover so the reader can
   * fly it in from where it stood rather than cutting to a new screen. */
  onOpen: (from: DOMRect | null) => void;
  onRemove: () => void;
  rowRef: (el: HTMLLIElement | null) => void;
}

export function ShelfBook({
  book,
  index,
  returnFrom,
  returning = false,
  onReturned,
  onBeforeMeasure,
  chapterCount,
  onOpen,
  onRemove,
  rowRef,
}: ShelfBookProps) {
  const [confirming, setConfirming] = useState(false);
  const [opening, setOpening] = useState(false);
  // The board has left (a view transition is carrying it): the rest of the
  // volume must not be photographed standing here without it.
  const [lifted, setLifted] = useState(false);
  const stageRef = useRef<HTMLSpanElement>(null);
  const rowEl = useRef<HTMLLIElement | null>(null);
  const jacket = useJacket(book.title, index);

  // Coming back from the reader: the book flies from where its cover stood
  // there into this scene, then the scroll pose takes over again.
  useLayoutEffect(() => {
    const node = stageRef.current;
    if (!node || !returnFrom) return;
    const finish = () => onReturned();
    if (reducedMotion()) {
      finish();
      return;
    }
    onBeforeMeasure();
    node.getAnimations().forEach((a) => a.cancel());
    const to = node.getBoundingClientRect();
    if (!to.width || !to.height) {
      finish();
      return;
    }
    const sx = returnFrom.width / to.width;
    const sy = returnFrom.height / to.height;
    const dx = returnFrom.left + returnFrom.width / 2 - (to.left + to.width / 2);
    const dy = returnFrom.top + returnFrom.height / 2 - (to.top + to.height / 2);
    const flight = node.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, opacity: 0.6 },
        { transform: "none", opacity: 1 },
      ],
      { duration: 640, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" },
    );
    let done = false;
    const land = () => {
      if (done) return;
      done = true;
      finish();
    };
    flight.finished.then(land).catch(() => undefined);
    const fallback = window.setTimeout(land, 860);
    return () => window.clearTimeout(fallback);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [returnFrom]);

  const ingesting = isIngesting(book.status);
  const failed = book.status === "failed";
  const pct = Math.round(book.progress * 100);
  const meta = metaLine(book, chapterCount);

  // The lean toward the pointer: -1..1 on each axis, written straight to the
  // row so the scroll pose and the lean compose in one transform.
  const lean = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.pointerType !== "mouse" || !rowEl.current) return;
    const r = e.currentTarget.getBoundingClientRect();
    const tx = ((e.clientX - r.left) / r.width) * 2 - 1;
    const ty = ((e.clientY - r.top) / r.height) * 2 - 1;
    rowEl.current.style.setProperty("--tx", tx.toFixed(3));
    rowEl.current.style.setProperty("--ty", ty.toFixed(3));
  };
  const unlean = () => {
    rowEl.current?.style.setProperty("--tx", "0");
    rowEl.current?.style.setProperty("--ty", "0");
  };

  const open = (button: HTMLButtonElement) => {
    if (opening) return;
    setOpening(true);
    const handOver = () => {
      // The cover, square to the reader by now: the flight carries it on.
      const block = button.querySelector(".book3d__front");
      const rect = block ? block.getBoundingClientRect() : null;
      // When the browser carries the board away, what was under it must not
      // be left standing on the shelf: the first page and the page block
      // would show as a blank sheet where the book had been. Committed now,
      // so the screen the transition photographs already has it.
      if (canCross()) flushSync(() => setLifted(true));
      onOpen(rect);
    };
    if (reducedMotion()) handOver();
    else window.setTimeout(handOver, OPEN_MS);
  };

  return (
    <li
      className={[
        "shelf-row",
        opening && "shelf-row--opening",
        lifted && "shelf-row--lifted",
        returning && "shelf-row--returning",
        ingesting && "shelf-row--working",
        failed && "shelf-row--failed",
      ]
        .filter(Boolean)
        .join(" ")}
      style={jacketStyle(jacket)}
      ref={(el) => {
        rowEl.current = el;
        rowRef(el);
      }}
    >
      <div className="shelf-row__scene" aria-hidden="true">
        <Motif jacket={jacket} className="shelf-row__art" />
      </div>

      <button
        type="button"
        className="shelf-book"
        aria-label={`Open ${book.title}${book.author ? ` · ${book.author}` : ""} · ${meta}`}
        onClick={(e) => open(e.currentTarget)}
        onPointerMove={lean}
        onPointerLeave={unlean}
      >
        <span className="shelf-book__stage" ref={stageRef}>
          <Book3D
            title={book.title}
            author={book.author}
            jacket={jacket}
            pages={book.pages}
          />
        </span>
      </button>

      <p className="shelf-row__caption" aria-hidden="true">
        {book.author && <span>{book.author}</span>}
        <span className="shelf-row__meta">{meta}</span>
      </p>

      {ingesting && (
        <span
          className="shelf-row__progress"
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Indexing ${book.title}`}
        >
          <span style={{ width: `${pct}%` }} />
        </span>
      )}

      <div
        className={
          confirming ? "shelf-row__bin shelf-row__bin--open" : "shelf-row__bin"
        }
      >
        {confirming ? (
          <>
            <span className="shelf-row__ask">Remove?</span>
            <button
              type="button"
              className="icon-btn icon-btn--danger"
              aria-label={`Remove ${book.title}`}
              onClick={() => {
                setConfirming(false);
                onRemove();
              }}
            >
              <IconCheck size={15} />
            </button>
            <button
              type="button"
              className="icon-btn"
              aria-label="Keep this book"
              onClick={() => setConfirming(false)}
            >
              <IconClose size={15} />
            </button>
          </>
        ) : (
          <Tip label="Remove from library">
            <button
              type="button"
              className="icon-btn shelf-row__delete"
              aria-label={`Remove ${book.title}`}
              onClick={() => setConfirming(true)}
            >
              <IconTrash size={15} />
            </button>
          </Tip>
        )}
      </div>

      {failed && (
        <p className="shelf-row__error">Indexing failed — remove and re-upload.</p>
      )}
    </li>
  );
}

/**
 * The last scene: an empty slot the size of a book, waiting for one. It is
 * both the click target and the drop target.
 */
export function ShelfAddRow({
  onUpload,
  maxMb,
}: {
  onUpload: (file: File) => void;
  maxMb: number;
}) {
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) onUpload(file);
  };

  return (
    <li className="shelf-row shelf-row--add">
      <button
        type="button"
        className={dragging ? "shelf-add is-drag" : "shelf-add"}
        onClick={() => fileRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
      >
        <span className="shelf-add__slot" aria-hidden="true">
          <IconPlus size={20} />
        </span>
        <span className="shelf-add__words">
          <span className="shelf-add__label">Add a book</span>
          <span className="shelf-add__hint">
            Drop a PDF here or click to choose · up to {maxMb} MB
          </span>
        </span>
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="application/pdf,.pdf"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onUpload(file);
          e.target.value = "";
        }}
      />
    </li>
  );
}

/** Held while the library loads: a scene and a book with nothing on it. */
export function ShelfGhostRow() {
  return (
    <li className="shelf-row shelf-row--ghost" aria-hidden="true">
      <div className="shelf-row__scene" />
      <div className="shelf-book">
        <span className="shelf-book__stage">
          <span className="book3d book3d--ghost">
            <span className="book3d__body">
              <span className="book3d__face book3d__front" />
            </span>
          </span>
        </span>
      </div>
    </li>
  );
}
