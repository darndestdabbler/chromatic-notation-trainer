// Touch's drawing, shared by the NoteComb (noteComb.ts): the operator's
// instrument played on the screen, not a piano keyboard (2026-12-06). Its
// hexagons are drawn from the pack in one of three faces: heads on a staff,
// letters, and large heads; what is marked on them is drawn over them. Each
// hexagon's drawing is in its own units about its centre, so a drawing is the
// same wherever it is.
// Pitches are written MIDI numbers (60 is middle C).
import type { Key } from "../music/phrase";
import type { Notation } from "../pack/notation";
import { INK_SPACE, quarterNoteScene, resolveHead, type ResolvedHead } from "../notation/scene";
import { KEY_COLOURS, PRESSED_STROKE } from "./keyboard";

/** How far from a hexagon a touch still reaches it, as a share of a hexagon's width. */
export const REACH = 1 / 4;
/** How much wider the seam between the thumbs' halves is than the others, as a share of a hexagon's width: about 4 points at 360 wide. */
export const SEAM = 1 / 13;

/** A point in a layout's units, y growing downwards. */
interface Point {
  x: number;
  y: number;
}

/** How far a point lies from a convex polygon, its corners in order: 0 inside it. */
export function polygonDistance(corners: Point[], p: Point): number {
  let [inside, outside, best] = [false, false, Infinity];
  for (const [i, a] of corners.entries()) {
    const b = corners[(i + 1) % corners.length];
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const cross = dx * (p.y - a.y) - dy * (p.x - a.x);
    if (cross > 0) inside = true;
    if (cross < 0) outside = true;
    const t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy)));
  }
  return inside && outside ? best : 0;
}

// ---- The hexagons drawn -----------------------------------------------------

/** Heads on a staff, letters, or large heads. */
export type TouchFace = "staff" | "letters" | "heads";

/**
 * Kite 4-369's colour and fill of each pitch class, C first: the sequence a
 * pack whose heads have one colour takes for its letters.
 */
export const KITE_SEQUENCE: readonly { color: string; hollow: boolean }[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(
  (pc) => ({ color: ["#000000", "#50b4e9", "#cc79a7"][pc % 3], hollow: pc % 2 === 1 }),
);

/** A hexagon's face, pale, alternating along a row. */
const FACE = { even: "#ececec", odd: "#f5f5f5" } as const;
/** The white seams between the hexagons, drawn on each hexagon's edge. */
const SEAM_STROKE = 2;
const PRESSED_FILL = "#bbdefb";
/** A dimmed hexagon's drawing, over its face, under its outline. */
const DIMMED_OPACITY = 0.3;
const HINT_COLOUR = "#ffd54f";
const HINT_STROKE = 5;
/**
 * The staff's lines and ledgers in semitones, the same in every pack, and a
 * ledger's length in head widths, as svg.ts draws them (0.1 and 0.2 of Kite's
 * staff space, INK_SPACE).
 */
const STAFF_LINE = 0.1 * INK_SPACE;
const LEDGER = 0.2 * INK_SPACE;
const LEDGER_LENGTH_HEADS = 1.5;
/** A large head's height and width at most, as shares of a hexagon's width: inside the hexagon. */
const LARGE_HEAD = 0.6;
const LARGE_HEAD_WIDTH = 0.75;
/** The letters' outline on a hollow head's hexagon, and how far a letter's colour is inset from the hexagon's edge. */
const LETTER_OUTLINE = 4;
const LETTER_INSET = 3;

const SHARPS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const FLATS = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];

export const n = (value: number) => String(Math.round(value * 1000) / 1000);

/** What the hexagons' drawing takes from a layout, the NoteComb's. */
type Hexes = { hexWidth: number; hexagon: Point[] };

/**
 * The twelve pitch classes' letters, C first, spelled once for a key: with
 * flats in a key whose signature has flats (a flat tonic, F major, or D, G,
 * C or F minor), with sharps otherwise.
 */
export function touchLetters(key: Key): string[] {
  const { step, alter } = key.tonic;
  const flatSteps = key.mode === "major" ? ["f"] : ["d", "g", "c", "f"];
  return alter < 0 || (alter === 0 && flatSteps.includes(step)) ? [...FLATS] : [...SHARPS];
}

/** Whether a #rgb or #rrggbb colour is dark enough to want white writing on it. */
function dark(colour: string): boolean {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(colour)?.[1];
  if (!hex) return false;
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join("") : hex;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b < 128;
}

/** A head centred at (x, y) scaled by `scale`, a hollow head over a fill of its outline in `surface`, its hexagon's face, as svg.ts draws it. */
function head(notation: Notation, h: ResolvedHead, x: number, y: number, scale: number, surface: string): string {
  const shape = notation.shapes[h.shape];
  const transform = `transform="translate(${n(x)} ${n(y)}) scale(${n(scale)})"`;
  if (!(h.hollow && shape.svgHollowPath)) {
    return `<path d="${shape.svgPath}" fill="${h.color}" fill-rule="evenodd" ${transform}/>`;
  }
  return (
    `<path d="${shape.svgPath}" fill="${surface}" ${transform}/>` +
    `<path d="${shape.svgPath} ${shape.svgHollowPath}" fill="${h.color}" fill-rule="evenodd" ${transform}/>`
  );
}

const hLine = (cls: string, x1: number, x2: number, y: number, thickness: number) =>
  `<line class="${cls}" x1="${n(x1)}" y1="${n(y)}" x2="${n(x2)}" y2="${n(y)}" stroke="#000000" stroke-width="${n(thickness)}"/>`;

/** One of the staff's lines from 0 to `width` at height y, at the score's thickness for a semitone `u` high (svg.ts). */
export const staffLine = (width: number, y: number, u: number) => hLine("line", 0, width, y, STAFF_LINE * u);

/**
 * A written pitch's crotchet head and the ledgers the pack gives it, as the
 * score draws them, about x 0: `y` gives the height of a semitone over the
 * staff's middle and `u` is a semitone's height. A hollow head is filled with
 * its hexagon's face.
 */
export function staffHead(notation: Notation, written: number, u: number, y: (semitone: number) => number): string {
  const scene = quarterNoteScene(notation, written);
  const shape = notation.shapes[scene.head.shape];
  const scale = (shape.semitoneHeight / shape.naturalHeight) * u;
  const half = (shape.naturalWidth * scale * LEDGER_LENGTH_HEADS) / 2;
  const ledgers = scene.ledgers.map((l) => hLine("ledger", -half, half, y(l), LEDGER * u));
  return ledgers.join("") + head(notation, scene.head, 0, y(scene.head.y), scale, faceOf(written % 12));
}

/** A letter centred at (x, y), its size in units. */
const letter = (text: string, x: number, y: number, size: number, fill: string, anchor: "middle" | "start") =>
  `<text class="letter" x="${n(x)}" y="${n(y)}" font-family="sans-serif" font-size="${n(size)}" font-weight="600" ` +
  `text-anchor="${anchor}" fill="${fill}">${text}</text>`;

/** A hexagon's face, by its pitch class. */
const faceOf = (pc: number) => (pc % 2 === 0 ? FACE.even : FACE.odd);

/** A polygon's path, its corners in order. */
const polygon = (corners: Point[]) => `M ${corners.map((c) => `${n(c.x)} ${n(c.y)}`).join(" L ")} Z`;

/** A hexagon's pale face at its centre, with its white seam and no outline. */
export const hexFace = (layout: Hexes, at: Point, pc: number) =>
  `<path class="face" d="${polygon(layout.hexagon)}" transform="translate(${n(at.x)} ${n(at.y)})" fill="${faceOf(pc)}" ` +
  `stroke="#ffffff" stroke-width="${SEAM_STROKE}"/>`;

/** A hexagon's outline about its centre when pressed (a hexagon has none otherwise), and the hint's ring inside it. */
function hexEdge(layout: Hexes, pressed: boolean, hinted: boolean): string {
  const edge = pressed
    ? `<path d="${polygon(layout.hexagon)}" fill="none" stroke="${KEY_COLOURS.pressed}" stroke-width="${PRESSED_STROKE}"/>`
    : "";
  if (!hinted) return edge;
  // The ring's middle half its width inside the edge.
  return (
    edge +
    `<path class="hint" d="${polygon(insetHexagon(layout, HINT_STROKE / 2))}" fill="none" stroke="${HINT_COLOUR}" stroke-width="${HINT_STROKE}"/>`
  );
}

/** A hexagon's corners about its centre drawn in by `inset` units on every side. */
const insetHexagon = (layout: Hexes, inset: number) => {
  const k = 1 - (2 * inset) / layout.hexWidth;
  return layout.hexagon.map((c) => ({ x: k * c.x, y: k * c.y }));
};

/**
 * A marked hexagon's drawing about its centre, over its drawing: dimmed, its
 * face (the pressed fill when pressed) hides all but DIMMED_OPACITY of it;
 * pressed, the pressed fill tints it and the heavier outline goes round it;
 * chosen (tapped for a strum), an outline of SET_FILL's brown, under a
 * pressed one; hinted, the hint's ring inside it.
 */
export function hexMark(
  layout: Hexes,
  pc: number,
  mark: { pressed?: boolean; hinted?: boolean; dim?: boolean; chosen?: boolean },
): string {
  const hexagon = polygon(layout.hexagon);
  const { pressed = false, hinted = false, dim, chosen } = mark;
  const cover = dim
    ? `<path d="${hexagon}" fill="${pressed ? PRESSED_FILL : faceOf(pc)}" fill-opacity="${n(1 - DIMMED_OPACITY)}"/>`
    : pressed
      ? `<path d="${hexagon}" fill="${PRESSED_FILL}" fill-opacity="${PRESSED_TINT}"/>`
      : "";
  const outline = chosen ? `<path class="chosen" d="${hexagon}" fill="none" stroke="${SET_FILL}" stroke-width="${PRESSED_STROKE}"/>` : "";
  return cover + outline + hexEdge(layout, pressed, hinted);
}

/**
 * A pitch class's hexagon drawer for the letters or the large heads, from the
 * pack: what the face takes from the pack and the key is worked out once, and
 * each hexagon is drawn about its centre, upright. Letters: the pitch class's
 * letter spelled once from the key on a hexagon of the head's colour, filled
 * for a solid head and outlined for a hollow one, or of KITE_SEQUENCE's where
 * the pack's heads have one colour. Large heads: the head centred and sized to
 * the hexagon's inside, with its letter over it unless the pack's twelve heads
 * all differ.
 */
export function buttonDrawer(layout: Hexes, notation: Notation, face: "letters" | "heads", key: Key) {
  const heads = Array.from({ length: 12 }, (_, pc) => resolveHead(notation, pc, "crotchet"));
  const oneColour = new Set(heads.map((h) => h.color.toLowerCase())).size === 1;
  const allDiffer = new Set(heads.map((h) => `${h.shape} ${h.hollow} ${h.color.toLowerCase()}`)).size === 12;
  const letters = touchLetters(key);
  const w = layout.hexWidth;
  return (pc: number): string => {
    if (face === "letters") {
      const { color, hollow } = oneColour ? KITE_SEQUENCE[pc] : heads[pc];
      const inset = LETTER_INSET + (hollow ? LETTER_OUTLINE / 2 : 0);
      // Two letters, as G#, fit across the hexagon.
      const size = 0.38 * w;
      return (
        `<path class="colour" d="${polygon(insetHexagon(layout, inset))}" ` +
        (hollow ? `fill="#ffffff" stroke="${color}" stroke-width="${LETTER_OUTLINE}"/>` : `fill="${color}"/>`) +
        letter(letters[pc], 0, 0.35 * size, size, !hollow && dark(color) ? "#ffffff" : "#000000", "middle")
      );
    }
    const shape = notation.shapes[heads[pc].shape];
    // With its letter over it, the head a little smaller and lower.
    const [k, y] = allDiffer ? [1, 0] : [0.75, 0.12 * w];
    const scale = k * Math.min((LARGE_HEAD * w) / shape.naturalHeight, (LARGE_HEAD_WIDTH * w) / shape.naturalWidth);
    return (
      head(notation, heads[pc], 0, y, scale, faceOf(pc)) + (allDiffer ? "" : letter(letters[pc], 0, -0.24 * w, 0.2 * w, "#000000", "middle"))
    );
  };
}

/** A layout drawn as one self-contained SVG, with room around it for a pressed outline. */
export function svgOf(layout: { width: number; height: number }, defs: string, drawn: string[]): string {
  const margin = PRESSED_STROKE / 2;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(-margin)} ${n(-margin)} ` +
    `${n(layout.width + 2 * margin)} ${n(layout.height + 2 * margin)}">` +
    defs +
    drawn.join("") +
    "</svg>"
  );
}

/** The brown of a chosen hexagon's outline and of a pull's line. */
export const SET_FILL = "#6f5a3a";
/** How much of a pressed hexagon's drawing the pressed fill over it hides. */
const PRESSED_TINT = 0.5;
