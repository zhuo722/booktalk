/**
 * What the pointer rests on in one exchange: a single answer sentence, or a
 * single source card. Sentences and sources light each other up, but a
 * sentence never lights its neighbours — several sentences often cite the
 * same passage, and only the one under the pointer is the one being read.
 */
export type Hover =
  | { kind: "sentence"; index: number; chunks: string[] }
  | { kind: "source"; chunk: string }
  | null;

/** A sentence is lit when it is the one hovered, or cites the hovered source. */
export function sentenceLit(hover: Hover, index: number, chunks: string[]): boolean {
  if (!hover) return false;
  return hover.kind === "sentence" ? hover.index === index : chunks.includes(hover.chunk);
}

/** A source is lit when it is the one hovered, or the hovered sentence cites it. */
export function sourceLit(hover: Hover, chunk: string): boolean {
  if (!hover) return false;
  return hover.kind === "sentence" ? hover.chunks.includes(chunk) : hover.chunk === chunk;
}
