import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/literata";
import "@fontsource-variable/literata/wght-italic.css";
import "@fontsource-variable/instrument-sans";
import "@fontsource-variable/spline-sans-mono";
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
import App from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
