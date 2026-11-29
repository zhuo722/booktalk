import { describe, expect, it } from "vitest";
import {
  hashString,
  jacketFor,
  mixHex,
  mixTheme,
  motifShapes,
  themeOf,
} from "../../components/cover";

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("jackets", () => {
  const jackets = Array.from({ length: 12 }, (_, i) => jacketFor(`Book ${i}`, i));

  it("sets every title and author line legibly on its cloth", () => {
    for (const j of jackets) {
      // Titles are large type; the author line is small, so both get 4.5:1.
      expect(contrast(j.ink, j.cloth)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(j.inkSoft, j.cloth)).toBeGreaterThanOrEqual(4.5);
      // Spine type also sits on the darker hinge shade.
      expect(contrast(j.ink, j.clothDeep)).toBeGreaterThanOrEqual(3);
    }
  });

  it("never puts the same cloth or motif on neighbouring books", () => {
    for (let i = 1; i < 12; i++) {
      expect(jackets[i].cloth).not.toBe(jackets[i - 1].cloth);
      expect(jackets[i].motif).not.toBe(jackets[i - 1].motif);
    }
    expect(new Set(jackets.slice(0, 7).map((j) => j.motif)).size).toBe(7);
  });

  it("draws the same cover for the same book every time", () => {
    const a = jacketFor("呐喊", 1);
    const b = jacketFor("呐喊", 1);
    expect(a).toEqual(b);
    expect(motifShapes(a.motif, a.seed)).toEqual(motifShapes(b.motif, b.seed));
    expect(hashString("呐喊")).not.toBe(hashString("朝花夕拾"));
  });

  it("lends every book a room its accent and its type read in", () => {
    for (const j of jackets) {
      const room = themeOf(j);
      // Accent text (links, the active chapter) on the ground…
      expect(contrast(room.accent, room.ground)).toBeGreaterThanOrEqual(4.5);
      // …paper type on an accent fill (buttons, the mic)…
      expect(contrast(room.accentInk, room.accent)).toBeGreaterThanOrEqual(4.5);
      // …and the app's own inks on the ground.
      expect(contrast("#5b554d", room.ground)).toBeGreaterThanOrEqual(4.5);
      expect(contrast("#1d1b18", room.ground)).toBeGreaterThanOrEqual(7);
    }
  });

  it("glides between two rooms in a straight line", () => {
    expect(mixHex("#000000", "#ffffff", 0)).toBe("#000000");
    expect(mixHex("#000000", "#ffffff", 1)).toBe("#ffffff");
    expect(mixHex("#000000", "#ffffff", 0.5)).toBe("#808080");
    const a = themeOf(jackets[0]);
    const b = themeOf(jackets[1]);
    expect(mixTheme(a, b, 0)).toEqual(a);
    expect(mixTheme(a, b, 1).ground).toBe(b.ground);
  });

  it("draws every motif as non-empty path data", () => {
    for (let i = 0; i < 7; i++) {
      const j = jacketFor(`Motif ${i}`, i);
      const shapes = motifShapes(j.motif, j.seed);
      expect(shapes.length).toBeGreaterThan(0);
      for (const s of shapes) expect(s.d).toMatch(/^M/);
    }
  });
});
