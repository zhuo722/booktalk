import { memo, useMemo } from "react";
import type { CSSProperties, Ref } from "react";
import { IconMark } from "./Icons";
import { isCjk, jacketFor, motifShapes } from "./cover";
import type { Jacket } from "./cover";

/** The custom properties every surface that wears a book's binding reads. */
export function jacketStyle(jacket: Jacket): CSSProperties {
  return {
    "--j-cloth": jacket.cloth,
    "--j-cloth-deep": jacket.clothDeep,
    "--j-foil": jacket.foil,
    "--j-ink": jacket.ink,
    "--j-ink-soft": jacket.inkSoft,
    "--j-wash": jacket.wash,
  } as CSSProperties;
}

export function useJacket(title: string, index: number): Jacket {
  return useMemo(() => jacketFor(title, index), [title, index]);
}

/** The stamped motif, alone: the cover's top two-thirds and the scene's art. */
export const Motif = memo(function Motif({
  jacket,
  className,
}: {
  jacket: Jacket;
  className?: string;
}) {
  const shapes = useMemo(
    () => motifShapes(jacket.motif, jacket.seed),
    [jacket.motif, jacket.seed],
  );
  return (
    <svg
      className={className}
      viewBox="0 0 100 150"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      {shapes.map((s, i) =>
        s.fill ? (
          <path key={i} d={s.d} fill="var(--j-foil)" opacity={s.opacity ?? 1} />
        ) : (
          <path
            key={i}
            d={s.d}
            fill="none"
            stroke="var(--j-foil)"
            strokeWidth={s.weight ?? 0.42}
            strokeLinecap="round"
            opacity={s.opacity ?? 1}
          />
        ),
      )}
    </svg>
  );
});

interface CoverArtProps {
  title: string;
  author?: string | null;
  jacket: Jacket;
}

/**
 * The front board, flat: motif above, type below, the BookTalk mark in the
 * corner like a publisher's device. Sized by its container, so the same
 * cover is legible on the shelf and in the reader.
 */
export function CoverArt({ title, author, jacket }: CoverArtProps) {
  const cjk = isCjk(title);
  return (
    <span
      className={cjk ? "cover cover--cjk" : "cover"}
      style={jacketStyle(jacket)}
    >
      <Motif jacket={jacket} className="cover__motif" />
      <span className="cover__device" aria-hidden="true">
        <IconMark size={14} />
      </span>
      <span className="cover__type">
        <span className="cover__title">{title}</span>
        {author && <span className="cover__author">{author}</span>}
      </span>
    </span>
  );
}

interface Book3DProps {
  title: string;
  author?: string | null;
  jacket: Jacket;
  /** Thickness follows the page count, within a believable range. */
  pages: number | null;
  /** The element that carries the pose; the shelf drives it with CSS vars. */
  objectRef?: Ref<HTMLSpanElement>;
  className?: string;
}

/**
 * A closed hardback as six faces in CSS 3D: the front board (the cover art,
 * hinged at the spine so it can swing open), the back board, the spine with
 * its title set the way the language reads, and three faces of page block.
 * The parent supplies the pose through --ry / --rx / --rz and the size
 * through --bw; the depth comes from the page count.
 */
export function Book3D({
  title,
  author,
  jacket,
  pages,
  objectRef,
  className,
}: Book3DProps) {
  const cjk = isCjk(title);
  const depth = Math.round(Math.min(44, Math.max(18, 12 + (pages ?? 60) * 0.32)));
  return (
    <span
      className={["book3d", cjk && "book3d--cjk", className]
        .filter(Boolean)
        .join(" ")}
      style={{ ...jacketStyle(jacket), "--bd": `${depth}px` } as CSSProperties}
      ref={objectRef}
      aria-hidden="true"
    >
      <span className="book3d__shadow" />
      <span className="book3d__body">
        <span className="book3d__face book3d__back" />
        <span className="book3d__face book3d__fore" />
        <span className="book3d__face book3d__top" />
        <span className="book3d__face book3d__bottom" />
        <span className="book3d__face book3d__spine">
          <span className="book3d__spine-title">{title}</span>
          {author && <span className="book3d__spine-author">{author}</span>}
          <span className="book3d__spine-device">
            <IconMark size={11} />
          </span>
        </span>
        {/* The front board turns on the spine, so it can be opened. Its
            inside (the endpaper) is drawn on its back face. */}
        <span className="book3d__face book3d__front">
          <span className="book3d__board">
            <CoverArt title={title} author={author} jacket={jacket} />
          </span>
          <span className="book3d__endpaper">
            <Motif jacket={jacket} className="book3d__endpaper-art" />
          </span>
        </span>
        <span className="book3d__face book3d__first-page" />
      </span>
    </span>
  );
}
