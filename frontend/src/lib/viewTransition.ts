import { flushSync } from "react-dom";

/** Which way the book is going: off the shelf into the reader, or back. */
export type Crossing = "open" | "back";

/**
 * Whether the browser can carry the book between the two screens itself.
 * Without View Transitions (or with reduced motion asked for) the app falls
 * back to its own flight, which animates the same cover by hand.
 */
export function canCross(): boolean {
  return (
    typeof document !== "undefined" &&
    typeof document.startViewTransition === "function" &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Swaps the screens inside a view transition. The cover, the book's title
 * and the wordmark carry a `view-transition-name` on both screens, so the
 * browser moves those three objects from where they stood to where they land
 * while everything else changes around them — on the GPU, in one movement,
 * with no blank frame between the screens.
 *
 * React commits synchronously inside the callback, so the new screen is
 * captured after it has rendered and its layout effects (scroll restore, the
 * room's colours) have run. Resolves when the movement has finished.
 */
export function cross(kind: Crossing, update: () => void): Promise<void> {
  if (!canCross()) {
    update();
    return Promise.resolve();
  }
  const root = document.documentElement;
  root.dataset.crossing = kind;
  const transition = document.startViewTransition(() => {
    flushSync(update);
  });
  return transition.finished
    .catch(() => undefined)
    .finally(() => {
      if (root.dataset.crossing === kind) delete root.dataset.crossing;
    });
}
