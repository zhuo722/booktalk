import type { RoomTheme } from "../components/cover";

let last = "";

/**
 * Writes the room of the book in front onto <html>, where the tokens resolve
 * (tokens.css points every "theme colour" at --accent and the canvas at
 * --ground). The shelf calls this once per scroll frame and the reader once
 * per book; an unchanged room is not written again.
 */
export function applyRoom(room: RoomTheme): void {
  const key = `${room.ground}${room.accent}${room.accentInk}`;
  if (key === last || typeof document === "undefined") return;
  last = key;
  const style = document.documentElement.style;
  style.setProperty("--ground", room.ground);
  style.setProperty("--accent", room.accent);
  style.setProperty("--accent-ink", room.accentInk);
  // The browser's own chrome (a phone's address bar) stands in the room too.
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", room.ground);
}
