/** What each ingestion stage is called wherever a book's progress shows. */
export const STAGE_LABELS: Record<string, string> = {
  parsing: "Reading pages",
  structuring: "Mapping chapters",
  chunking: "Cutting passages",
  contextualizing: "Adding context",
  summarizing: "Summarizing chapters",
  embedding: "Indexing passages",
};
