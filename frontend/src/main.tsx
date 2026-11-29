import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// Two faces. Literata with its optical-size axis, so display sizes draw the
// display cut and running text the text cut; Instrument Sans for controls.
import "@fontsource-variable/literata/opsz.css";
import "@fontsource-variable/literata/opsz-italic.css";
import "@fontsource-variable/instrument-sans";
// CJK serif for Chinese titles and pages: Literata has no CJK glyphs, so
// without this every Chinese title fell back to the platform's sans.
// Split by unicode-range: a page downloads only the slices its text uses.
import "@fontsource/noto-serif-sc/500.css";
import "@fontsource/noto-serif-sc/700.css";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/components.css";
import "./styles/shelf.css";
import "./styles/reading.css";
import "./styles/crossing.css";
import App from "./App";
import { canCross } from "./lib/viewTransition";

// Decided once, up front: the shelf keeps its chrome on screen while a book
// opens only when the browser is going to carry the book across itself.
if (canCross()) document.documentElement.classList.add("can-cross");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
