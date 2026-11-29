/**
 * The jacket a book wears: a cloth colour, a foil colour for the line work,
 * an ink for the type, and a generated motif. Everything is derived from the
 * book itself — its position on the shelf picks the cloth and the kind of
 * motif (so neighbours never share either), and a hash of its title seeds the
 * drawing (so two books with the same motif still differ) — never fetched,
 * never random.
 *
 * The motifs are geometry, not pictures: contour rings, a fan of rays, stacked
 * waves, a halftone field, Truchet arcs, an orbiting sun, bamboo strata. Each
 * is specified exactly in a 100×150 box and drawn in one foil colour, the way
 * a press stamps a cloth binding.
 */

export type MotifKind =
  | "contours"
  | "rays"
  | "waves"
  | "halftone"
  | "arcs"
  | "orbit"
  | "strata";

export interface Jacket {
  /** The cloth the boards are covered in. */
  cloth: string;
  /** A darker shade of the cloth for the spine hinge and the back board. */
  clothDeep: string;
  /** The stamped line work. */
  foil: string;
  /** Title and author on the cover and spine. */
  ink: string;
  /** Secondary type (author, publisher line) on the cloth. */
  inkSoft: string;
  /** A pale wash of the cloth for the scene the book stands in. */
  wash: string;
  motif: MotifKind;
  seed: number;
}

/**
 * Twelve bindings. Both type colours clear 4.5:1 on every cloth — the title
 * is large type and would pass at 3:1, but the author line is small — and
 * cover.test.ts holds them to it. Ordered so that walking the list never
 * puts two dark or two pale cloths side by side.
 */
const BINDINGS: Omit<Jacket, "motif" | "seed">[] = [
  { cloth: "#24423a", clothDeep: "#18302a", foil: "#d8b46a", ink: "#f4e9cf", inkSoft: "#d9cdb0", wash: "#dfe9e2" },
  { cloth: "#d7a53b", clothDeep: "#b4862a", foil: "#3b2a12", ink: "#221708", inkSoft: "#3b2a12", wash: "#f6ead0" },
  { cloth: "#6e2b2b", clothDeep: "#521e1f", foil: "#e7c38e", ink: "#f8ead6", inkSoft: "#e3cdb2", wash: "#f2e1dc" },
  { cloth: "#c9d6e8", clothDeep: "#a9bad3", foil: "#2c4bd8", ink: "#141c33", inkSoft: "#2a3550", wash: "#e3eaf5" },
  { cloth: "#1f2d4d", clothDeep: "#152039", foil: "#a9c0f7", ink: "#eef2ff", inkSoft: "#c7d2ef", wash: "#dfe5f2" },
  { cloth: "#efe5d0", clothDeep: "#d9cbae", foil: "#a2502c", ink: "#2b2219", inkSoft: "#5a4a3a", wash: "#f5efe3" },
  { cloth: "#1e5659", clothDeep: "#143f42", foil: "#f0d49c", ink: "#f6eedd", inkSoft: "#d5ccb6", wash: "#dcebea" },
  { cloth: "#aebb9d", clothDeep: "#929f81", foil: "#2e3b28", ink: "#1b2416", inkSoft: "#2e3b28", wash: "#e8ede0" },
  { cloth: "#4b2f52", clothDeep: "#36203c", foil: "#e6bbd3", ink: "#f8ecf3", inkSoft: "#dcc4d2", wash: "#ece2ee" },
  { cloth: "#e9b8a3", clothDeep: "#d39a83", foil: "#5b2414", ink: "#2a120b", inkSoft: "#4d2418", wash: "#f7e6de" },
  { cloth: "#3a414d", clothDeep: "#2a3039", foil: "#e8b76b", ink: "#f2eee6", inkSoft: "#d2ccc0", wash: "#e3e5ea" },
  { cloth: "#9c4a2d", clothDeep: "#7a3822", foil: "#fbe3c8", ink: "#fff6ea", inkSoft: "#fbe3c8", wash: "#f4e2d9" },
];

const MOTIFS: MotifKind[] = [
  "contours",
  "rays",
  "waves",
  "halftone",
  "arcs",
  "orbit",
  "strata",
];

/** FNV-1a: stable across sessions and platforms, which Math.random is not. */
export function hashString(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32: a tiny seeded generator, so one title always draws one cover. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function jacketFor(title: string, index: number): Jacket {
  const seed = hashString(title);
  const slot = Math.max(0, index);
  const binding = BINDINGS[slot % BINDINGS.length];
  // Motifs are walked in steps of three (0, 3, 6, 2, 5, 1, 4): seven books
  // in a row never repeat one, and neighbours are never the same family of
  // line. Hashing the title instead put two halftones side by side on a
  // shelf of five. The title still seeds every detail of the drawing.
  const motif = MOTIFS[(slot * 3) % MOTIFS.length];
  return { ...binding, motif, seed };
}

// ---------------------------------------------------------------- the room

/** WCAG relative luminance of a #rrggbb colour. */
export function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** The colours a book lends the screen it is in front of. */
export interface RoomTheme {
  /** The ground: the cloth washed out. */
  ground: string;
  /** Actions, links, the active chapter: the cloth itself, or — when the
   * cloth is too pale to carry type — the foil stamped on it. */
  accent: string;
  /** Type on an accent fill. */
  accentInk: string;
}

export function themeOf(jacket: Jacket): RoomTheme {
  const accent = luminance(jacket.cloth) < 0.18 ? jacket.cloth : jacket.foil;
  return { ground: jacket.wash, accent, accentInk: "#fbf8f1" };
}

/** A straight mix of two #rrggbb colours, t = 0 giving a and 1 giving b. */
export function mixHex(a: string, b: string, t: number): string {
  const k = Math.min(1, Math.max(0, t));
  let out = "#";
  for (const i of [1, 3, 5]) {
    const x = parseInt(a.slice(i, i + 2), 16);
    const y = parseInt(b.slice(i, i + 2), 16);
    out += Math.round(x + (y - x) * k)
      .toString(16)
      .padStart(2, "0");
  }
  return out;
}

/** The room between two books, for the shelf's glide from one to the next. */
export function mixTheme(a: RoomTheme, b: RoomTheme, t: number): RoomTheme {
  return {
    ground: mixHex(a.ground, b.ground, t),
    accent: mixHex(a.accent, b.accent, t),
    accentInk: a.accentInk,
  };
}

/** True when a title should be set as Chinese: vertical on the spine, wider. */
export function isCjk(text: string): boolean {
  return /[㐀-鿿豈-﫿]/.test(text);
}

// ---------------------------------------------------------------- motifs

export interface MotifShape {
  /** An SVG path in the 100×150 cover box. */
  d: string;
  /** Filled shapes (dots, the orbit's sun) rather than stroked lines. */
  fill?: boolean;
  /** Stroke weight in box units; the default is a fine stamped line. */
  weight?: number;
  opacity?: number;
}

const W = 100;
const H = 150;

function f(n: number): string {
  return (Math.round(n * 100) / 100).toString();
}

function contours(rand: () => number): MotifShape[] {
  const cx = 32 + rand() * 36;
  const cy = 34 + rand() * 30;
  const k1 = 3 + Math.floor(rand() * 3);
  const k2 = k1 + 2;
  const p1 = rand() * Math.PI * 2;
  const p2 = rand() * Math.PI * 2;
  const shapes: MotifShape[] = [];
  for (let ring = 0; ring < 17; ring++) {
    const r = 3 + ring * 5.4;
    const wobble = 0.05 + ring * 0.006;
    const points: string[] = [];
    for (let s = 0; s <= 96; s++) {
      const t = (s / 96) * Math.PI * 2;
      const rr =
        r *
        (1 + wobble * Math.sin(k1 * t + p1 + ring * 0.25) +
          wobble * 0.6 * Math.sin(k2 * t + p2));
      points.push(`${f(cx + rr * Math.cos(t))} ${f(cy + rr * Math.sin(t) * 1.08)}`);
    }
    shapes.push({ d: `M${points.join("L")}Z` });
  }
  return shapes;
}

function rays(rand: () => number): MotifShape[] {
  const ox = 22 + rand() * 56;
  const oy = H * (0.58 + rand() * 0.08);
  const count = 34 + Math.floor(rand() * 10);
  const shapes: MotifShape[] = [];
  for (let i = 0; i <= count; i++) {
    const t = Math.PI + (i / count) * Math.PI;
    const long = i % 2 === 0 ? 150 : 150 * (0.55 + rand() * 0.3);
    shapes.push({
      d: `M${f(ox + Math.cos(t) * 6)} ${f(oy + Math.sin(t) * 6)}L${f(ox + Math.cos(t) * long)} ${f(oy + Math.sin(t) * long)}`,
    });
  }
  shapes.push({
    d: `M${f(ox - 4)} ${f(oy)}A4 4 0 0 1 ${f(ox + 4)} ${f(oy)}Z`,
    fill: true,
  });
  return shapes;
}

function waves(rand: () => number): MotifShape[] {
  const freq = 0.06 + rand() * 0.05;
  const phase = rand() * Math.PI * 2;
  const shapes: MotifShape[] = [];
  for (let line = 0; line < 24; line++) {
    const y0 = 6 + line * 4.1;
    const amp = 1.2 + Math.sin((line / 24) * Math.PI) * (4 + rand() * 1.5);
    const pts: string[] = [];
    for (let x = -2; x <= W + 2; x += 2) {
      const y =
        y0 +
        amp * Math.sin(x * freq + phase + line * 0.32) +
        amp * 0.35 * Math.sin(x * freq * 2.3 + phase * 1.7);
      pts.push(`${f(x)} ${f(y)}`);
    }
    shapes.push({ d: `M${pts.join("L")}` });
  }
  return shapes;
}

function halftone(rand: () => number): MotifShape[] {
  const p1 = rand() * Math.PI * 2;
  const p2 = rand() * Math.PI * 2;
  const shapes: MotifShape[] = [];
  const step = 7.2;
  let d = "";
  for (let row = 0; row < 14; row++) {
    for (let col = 0; col < 15; col++) {
      const x = col * step + (row % 2 ? step / 2 : 0) - 1;
      const y = row * step + 4;
      const field =
        (Math.sin(x * 0.07 + p1) + Math.cos(y * 0.055 + p2) + 2) / 4;
      const r = 0.25 + field * field * 3.1;
      d += `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 0 ${f(r * 2)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-r * 2)} 0`;
    }
  }
  shapes.push({ d, fill: true });
  return shapes;
}

function arcs(rand: () => number): MotifShape[] {
  const size = 12.5;
  let d = "";
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const x = col * size;
      const y = row * size;
      const h = size / 2;
      if (rand() < 0.5) {
        d += `M${f(x + h)} ${f(y)}A${f(h)} ${f(h)} 0 0 1 ${f(x)} ${f(y + h)}`;
        d += `M${f(x + size)} ${f(y + h)}A${f(h)} ${f(h)} 0 0 0 ${f(x + h)} ${f(y + size)}`;
      } else {
        d += `M${f(x + h)} ${f(y)}A${f(h)} ${f(h)} 0 0 0 ${f(x + size)} ${f(y + h)}`;
        d += `M${f(x)} ${f(y + h)}A${f(h)} ${f(h)} 0 0 1 ${f(x + h)} ${f(y + size)}`;
      }
    }
  }
  return [{ d, weight: 0.9 }];
}

function orbit(rand: () => number): MotifShape[] {
  const cx = 30 + rand() * 40;
  const cy = 40 + rand() * 18;
  const r = 15 + rand() * 6;
  const shapes: MotifShape[] = [
    {
      d: `M${f(cx - r)} ${f(cy)}a${f(r)} ${f(r)} 0 1 0 ${f(r * 2)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-r * 2)} 0`,
      fill: true,
      opacity: 0.92,
    },
  ];
  for (let i = 1; i <= 8; i++) {
    const rr = r + i * 5.5;
    const start = -Math.PI * (0.15 + rand() * 0.2);
    const end = start + Math.PI * (0.7 + rand() * 0.9);
    const x1 = cx + rr * Math.cos(start);
    const y1 = cy + rr * Math.sin(start);
    const x2 = cx + rr * Math.cos(end);
    const y2 = cy + rr * Math.sin(end);
    const large = end - start > Math.PI ? 1 : 0;
    shapes.push({
      d: `M${f(x1)} ${f(y1)}A${f(rr)} ${f(rr)} 0 ${large} 1 ${f(x2)} ${f(y2)}`,
    });
  }
  // A horizon under the sun.
  for (let i = 0; i < 5; i++) {
    const y = cy + r + 14 + i * 3.2;
    shapes.push({ d: `M0 ${f(y)}L${W} ${f(y)}`, weight: 0.45 - i * 0.05 });
  }
  return shapes;
}

function strata(rand: () => number): MotifShape[] {
  const shapes: MotifShape[] = [];
  let x = 4;
  while (x < W - 2) {
    let y = -2;
    let d = "";
    const top = 4 + rand() * 30;
    y = top;
    while (y < 98) {
      const seg = 6 + rand() * 18;
      d += `M${f(x)} ${f(y)}L${f(x)} ${f(Math.min(98, y + seg))}`;
      y += seg + 1.6;
    }
    shapes.push({ d, weight: 0.5 + rand() * 1.1 });
    x += 3 + rand() * 4.5;
  }
  return shapes;
}

const DRAW: Record<MotifKind, (rand: () => number) => MotifShape[]> = {
  contours,
  rays,
  waves,
  halftone,
  arcs,
  orbit,
  strata,
};

export function motifShapes(kind: MotifKind, seed: number): MotifShape[] {
  return DRAW[kind](seeded(seed));
}
