// The touch instrument, the PitchOct (Touch on the screen): the operator's
// instrument (2026-12-06), named for its two thumbs, one giving the pitch
// class and the other the octave (2026-12-08), played on the screen, not a
// piano keyboard. Twelve buttons of the pitch
// classes and octave strings: the buttons pick the note's name and a string
// its octave, as a head gives the pitch class and the staff the octave. Since
// the consultation of 2026-12-07 it is played with two thumbs, six buttons to
// a thumb, in two rows of six over a row of strings; since 2026-12-08 the
// strings run mirrored, so each thumb has its own. Since session 98 (the
// Real Staff PitchOct) the buttons are tilted hexagons climbing one real
// staff of the pack, a semitone a step.
// Pitches are written MIDI numbers (60 is middle C).
//
// The buttons are drawn from the pack in one of three faces: heads on a
// staff, letters, and large heads. Each button and string is a `<g>` moved
// to its place (a button's about its hexagon's centre), its drawing in its
// own units, so a drawing is the same wherever it is.
import type { Key } from "../music/phrase";
import type { Notation } from "../pack/notation";
import { quarterNoteScene, resolveHead, type ResolvedHead } from "../notation/scene";
import { KEY_COLOURS, PRESSED_STROKE } from "./keyboard";

/** How far from a button or string a touch still reaches it, as a share of a hexagon's width. */
export const REACH = 1 / 4;
/** The space between the hexagons and the strings, as a share of a hexagon's height. */
const SPACE = 1 / 5;
/**
 * The honeycomb's tilt (the operator's consultation of 2026-12-08): each step
 * right along a row climbs one semitone's height and the top row stands a
 * tritone over the bottom, which with regular hexagons fixes it, the same for
 * every pack (6.5 tan θ = √3/2, about 7.6°).
 */
const TILT = Math.atan(Math.sqrt(3) / 13);
/** How much wider the seam between the thumbs' halves is than the others, as a share of a hexagon's width: about 4 points at 360 wide. */
export const SEAM = 1 / 13;

const pitchClass = (midi: number) => ((midi % 12) + 12) % 12;

// ---- The PitchOct laid out --------------------------------------------------

/** The default strings, each by the C it starts on: C3-B3 to C6-B6 (the exercises reach C6). */
export const PITCH_OCT_STRINGS: readonly number[] = [48, 60, 72, 84];

/**
 * The buttons by row, bottom first, left to right: G# A A# B C C# along the
 * bottom, D D# E F F# G along the top, half a hexagon to the left, so each
 * hexagon has the notes a semitone either side of it beside it, B beside C,
 * and a tritone over each bottom hexagon is the top one up and left of it.
 * The first three of each row are the left thumb's, the rest the right's.
 */
const ROWS = [
  [8, 9, 10, 11, 0, 1],
  [2, 3, 4, 5, 6, 7],
];

/** Which thumb a cell is under: left or right of the seam (the consultation of 2026-12-08). */
export type PitchOctSide = "left" | "right";

/** A point in the PitchOct's units, y growing downwards. */
interface Point {
  x: number;
  y: number;
}

/** A string's cell of the PitchOct, a box in its units. */
interface Cell extends Point {
  width: number;
  height: number;
}

/** The PitchOct laid out: its twelve hexagons, its strings and the octave mark, in a box `width` by `height`. */
export interface PitchOct {
  width: number;
  height: number;
  /** A hexagon's width, flat side to flat side. */
  hexWidth: number;
  /** A semitone's height: what each step right along a row climbs. */
  semitone: number;
  /** A hexagon's six corners about its centre, the same for every button: pointed at top and bottom, tilted. */
  hexagon: Point[];
  /** Each button by its hexagon's centre. */
  buttons: (Point & { pitchClass: number; side: PitchOctSide })[];
  /**
   * Each cell of a string by the C it starts on, left to right: mirrored, so
   * each string but the highest has a cell on each side, and the highest one
   * in the middle, on neither. With the strum line, one cell across the
   * whole row, by the lowest string's C, on neither side.
   */
  strings: (Cell & { lowest: number; side?: PitchOctSide })[];
  /** With the strum line, each string by its C and the middle of the place it would stand at, its number drawn grey behind the line. */
  behind?: { lowest: number; x: number }[];
  /** The octave mark's place, under the seam where B meets C, where the next octave begins. */
  mark: Point;
}

/** A point of the untilted honeycomb (y up, a hexagon one wide) turned by the tilt, y growing downwards. */
const tilted = (x: number, y: number): Point => ({
  x: x * Math.cos(TILT) - y * Math.sin(TILT),
  y: -(x * Math.sin(TILT) + y * Math.cos(TILT)),
});

/**
 * The PitchOct fitted to a width: twelve regular hexagons, pointed at top and
 * bottom, in two rows of six (ROWS), the honeycomb tilted so each step right
 * along a row climbs one semitone's height and the top row stands a tritone
 * over the bottom; the right thumb's half a little further right, its seam
 * SEAM wider than the others; the octave mark under the seam where B meets C.
 * Under the hexagons, a space a fifth of a hexagon's height below, a row of
 * strings a hexagon high, mirrored so each thumb has its own, the lowest at
 * both outer edges and the highest once in the middle (3 4 5 6 5 4 3 for the
 * default four), one for each C given. With `strumLine` (Pluck and Strum with
 * the octave automatic, session 91) the row is one strum line with no side,
 * each string's octave kept behind it about where its string stands. The
 * height is what the face takes at that width.
 */
export function pitchOctLayout(
  width: number,
  strings: readonly number[] = PITCH_OCT_STRINGS,
  options: { strumLine?: boolean } = {},
): PitchOct {
  // The honeycomb a hexagon wide, untilted: a bottom hexagon i at (i, 0), a top one i at (i - 1/2, 3/2 of a side).
  const s = 1 / Math.sqrt(3);
  const corners = [30, 90, 150, 210, 270, 330].map((a) => tilted(s * Math.cos((a * Math.PI) / 180), s * Math.sin((a * Math.PI) / 180)));
  const units = ROWS.flatMap((row, r) =>
    row.map((pitchClass, i) => {
      const side: PitchOctSide = i < 3 ? "left" : "right";
      const centre = tilted(i - r / 2, r * 1.5 * s);
      return { pitchClass, side, x: centre.x + (side === "right" ? SEAM : 0), y: centre.y };
    }),
  );
  const all = units.flatMap((b) => corners.map((c) => ({ x: b.x + c.x, y: b.y + c.y })));
  const [left, top] = [Math.min(...all.map((p) => p.x)), Math.min(...all.map((p) => p.y))];
  const w = width / (Math.max(...all.map((p) => p.x)) - left);
  const buttons = units.map((b) => ({ ...b, x: (b.x - left) * w, y: (b.y - top) * w }));
  const hexagon = corners.map((c) => ({ x: c.x * w, y: c.y * w }));
  const h = 2 * s * w;
  const under = (Math.max(...all.map((p) => p.y)) - top) * w + SPACE * h;
  // Under the seam between B and C, in the notch between their lower points.
  const notch = tilted(3.5, -0.75 * s);
  const mark = { x: (notch.x + SEAM - left) * w, y: (notch.y - top) * w };
  const sorted = [...strings].sort((a, b) => a - b);
  const highest = sorted.length - 1;
  const mirrored = [...sorted, ...sorted.slice(0, highest).reverse()];
  const each = width / mirrored.length;
  const placed = mirrored.map((lowest, i) => ({
    lowest,
    ...(i !== highest && { side: (i < highest ? "left" : "right") as PitchOctSide }),
    x: i * each,
    y: under,
    width: each,
    height: h,
  }));
  const face = { width, height: under + h, hexWidth: w, semitone: w * Math.sin(TILT), hexagon, buttons, mark };
  if (!options.strumLine) return { ...face, strings: placed };
  const line = { lowest: sorted[0], x: 0, y: under, width, height: h };
  return { ...face, strings: [line], behind: placed.map((s) => ({ lowest: s.lowest, x: s.x + s.width / 2 })) };
}

/** How far a point lies from a cell: 0 inside it. */
const distance = (c: Cell, p: Point) =>
  Math.hypot(Math.max(c.x - p.x, 0, p.x - (c.x + c.width)), Math.max(c.y - p.y, 0, p.y - (c.y + c.height)));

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

/** A button's hexagon, its corners in their places. */
const hexagonOf = (pitchOct: PitchOct, button: Point): Point[] =>
  pitchOct.hexagon.map((c) => ({ x: button.x + c.x, y: button.y + c.y }));

/**
 * The hexagon or the string a point is in, or the nearest within a quarter of
 * a hexagon's width of it (so a point in a seam, or just outside the face,
 * gives the nearer), with its side (none for the middle string, nor the strum
 * line, given as its lowest string), or undefined for a point farther from
 * every one, as in an empty corner of the face.
 */
export function pitchOctAt(
  pitchOct: PitchOct,
  point: Point,
): ({ pitchClass: number } | { string: number }) & { side?: PitchOctSide } | undefined {
  let nearest: PitchOct["buttons"][number] | PitchOct["strings"][number] | undefined;
  let best = REACH * pitchOct.hexWidth;
  for (const cell of [...pitchOct.buttons, ...pitchOct.strings]) {
    const d = "pitchClass" in cell ? polygonDistance(hexagonOf(pitchOct, cell), point) : distance(cell, point);
    if (d < best) [nearest, best] = [cell, d];
    if (d === 0) break;
  }
  if (!nearest) return undefined;
  const side = nearest.side && { side: nearest.side };
  return "pitchClass" in nearest ? { pitchClass: nearest.pitchClass, ...side } : { string: nearest.lowest, ...side };
}

// ---- The buttons drawn ------------------------------------------------------

/** Heads on a staff, letters, or large heads. */
export type TouchFace = "staff" | "letters" | "heads";

/**
 * Kite 4-369's colour and fill of each pitch class, C first: the sequence a
 * pack whose heads have one colour takes for its letters.
 */
export const KITE_SEQUENCE: readonly { color: string; hollow: boolean }[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(
  (pc) => ({ color: ["#50b4e9", "#cc79a7", "#000000"][pc % 3], hollow: pc % 2 === 1 }),
);

/** A hexagon's face, pale, alternating along a row; a string's face. */
const FACE = { even: "#ececec", odd: "#f5f5f5" } as const;
/** The white seams between the hexagons, drawn on each hexagon's edge. */
const SEAM_STROKE = 2;
const OUTLINE = "#8d8d8d";
const PRESSED_FILL = "#bbdefb";
/** A dimmed button's drawing, over its face, under its outline. */
const DIMMED_OPACITY = 0.3;
const HINT_COLOUR = "#ffd54f";
const HINT_STROKE = 5;
/** The staff's lines and ledgers in staff spaces, a ledger's length in head widths, as svg.ts draws them. */
const STAFF_LINE_SPACES = 0.1;
const LEDGER_SPACES = 0.2;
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

/** What the hexagons' drawing takes from a layout, the PitchOct's or the NoteComb's. */
type Hexes = Pick<PitchOct, "hexWidth" | "hexagon">;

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

/** A head centred at (x, y) scaled by `scale`, a hollow head over a white fill of its outline, as svg.ts draws it. */
function head(notation: Notation, h: ResolvedHead, x: number, y: number, scale: number): string {
  const shape = notation.shapes[h.shape];
  const transform = `transform="translate(${n(x)} ${n(y)}) scale(${n(scale)})"`;
  if (!(h.hollow && shape.svgHollowPath)) {
    return `<path d="${shape.svgPath}" fill="${h.color}" fill-rule="evenodd" ${transform}/>`;
  }
  return (
    `<path d="${shape.svgPath}" fill="#ffffff" ${transform}/>` +
    `<path d="${shape.svgPath} ${shape.svgHollowPath}" fill="${h.color}" fill-rule="evenodd" ${transform}/>`
  );
}

const hLine = (cls: string, x1: number, x2: number, y: number, thickness: number) =>
  `<line class="${cls}" x1="${n(x1)}" y1="${n(y)}" x2="${n(x2)}" y2="${n(y)}" stroke="#000000" stroke-width="${n(thickness)}"/>`;

/** One of the staff's lines from 0 to `width` at height y, at the score's thickness for a semitone `u` high (svg.ts). */
export const staffLine = (notation: Notation, width: number, y: number, u: number) =>
  hLine("line", 0, width, y, STAFF_LINE_SPACES * notation.staff.semitonesPerStaffSpace * u);

/**
 * A written pitch's crotchet head and the ledgers the pack gives it, as the
 * score draws them, about x 0: `y` gives the height of a semitone over the
 * staff's middle and `u` is a semitone's height.
 */
export function staffHead(notation: Notation, written: number, u: number, y: (semitone: number) => number): string {
  const space = notation.staff.semitonesPerStaffSpace;
  const scene = quarterNoteScene(notation, written);
  const shape = notation.shapes[scene.head.shape];
  const scale = (shape.semitoneHeight / shape.naturalHeight) * u;
  const half = (shape.naturalWidth * scale * LEDGER_LENGTH_HEADS) / 2;
  const ledgers = scene.ledgers.map((l) => hLine("ledger", -half, half, y(l), LEDGER_SPACES * space * u));
  return ledgers.join("") + head(notation, scene.head, 0, y(scene.head.y), scale);
}

/**
 * The written pitch each pitch class's hexagon shows on the staff face: in
 * the window G# to G around the C at or under the staff's middle (the grid's
 * semitone 0 is middle C, so C5 for every bundled pack's midpoint, 12).
 */
export function pitchOctWritten(notation: Notation, pc: number): number {
  const { midpoint } = notation.staff;
  return 60 + midpoint - pitchClass(midpoint) + (pc >= 8 ? pc - 12 : pc);
}

/**
 * The staff face: one staff of the pack across the whole PitchOct, its lines
 * at their heights, each hexagon's pitch at its centre's (the hexagons climb a
 * semitone a step), so every line of the score's staff runs unbroken from
 * edge to edge; and each pitch class's ledgers and head about its hexagon's
 * centre, as the score draws them, lines and ledgers at the engine's
 * defaults (svg.ts).
 */
function staffFace(pitchOct: PitchOct, notation: Notation) {
  const { midpoint } = notation.staff;
  const u = pitchOct.semitone;
  const c = pitchOct.buttons.find((b) => b.pitchClass === 0)!;
  // The height of a semitone over the staff's middle, from C's hexagon's centre.
  const y = (semitone: number) => c.y - (semitone - (pitchOctWritten(notation, 0) - 60 - midpoint)) * u;
  const lines = quarterNoteScene(notation, 60)
    .staffLines.map((s) => staffLine(notation, pitchOct.width, y(s), u))
    .join("");
  const button = (pc: number, centre: number): string =>
    staffHead(notation, pitchOctWritten(notation, pc), u, (s) => y(s) - centre);
  return { lines, button };
}

/** A letter centred at (x, y), its size in units. */
const letter = (text: string, x: number, y: number, size: number, fill: string, anchor: "middle" | "start") =>
  `<text class="letter" x="${n(x)}" y="${n(y)}" font-family="sans-serif" font-size="${n(size)}" font-weight="600" ` +
  `text-anchor="${anchor}" fill="${fill}">${text}</text>`;

/** A string's face, `width` by `height` in its own units, its corners `radius`. */
const cellFace = (w: number, h: number, fill: string, radius: number) =>
  `<rect x="0" y="0" width="${n(w)}" height="${n(h)}" rx="${n(radius)}" fill="${fill}"/>`;

/** A string's outline over its drawing, heavier when pressed, and the hint's ring inside it. */
function cellEdge(w: number, h: number, pressed: boolean, hinted: boolean, radius: number): string {
  const edge =
    `<rect x="0" y="0" width="${n(w)}" height="${n(h)}" rx="${n(radius)}" fill="none" ` +
    (pressed ? `stroke="${KEY_COLOURS.pressed}" stroke-width="${PRESSED_STROKE}"/>` : `stroke="${OUTLINE}" stroke-width="1"/>`);
  if (!hinted) return edge;
  const half = HINT_STROKE / 2;
  return (
    edge +
    `<rect class="hint" x="${n(half)}" y="${n(half)}" width="${n(w - HINT_STROKE)}" height="${n(h - HINT_STROKE)}" ` +
    `rx="${n(Math.max(0, radius - half))}" fill="none" stroke="${HINT_COLOUR}" stroke-width="${HINT_STROKE}"/>`
  );
}

/** A button's face, by its pitch class. */
const faceOf = (pc: number) => (pc % 2 === 0 ? FACE.even : FACE.odd);

/** A polygon's path, its corners in order. */
const polygon = (corners: Point[]) => `M ${corners.map((c) => `${n(c.x)} ${n(c.y)}`).join(" L ")} Z`;

/** A hexagon's pale face at its centre, with its white seam and no outline. */
export const hexFace = (layout: Hexes, at: Point, pc: number) =>
  `<path class="face" d="${polygon(layout.hexagon)}" transform="translate(${n(at.x)} ${n(at.y)})" fill="${faceOf(pc)}" ` +
  `stroke="#ffffff" stroke-width="${SEAM_STROKE}"/>`;

/** A hexagon's outline about its centre when pressed (a hexagon has none otherwise), and the hint's ring inside it. */
function hexEdge(pitchOct: Hexes, pressed: boolean, hinted: boolean): string {
  const edge = pressed
    ? `<path d="${polygon(pitchOct.hexagon)}" fill="none" stroke="${KEY_COLOURS.pressed}" stroke-width="${PRESSED_STROKE}"/>`
    : "";
  if (!hinted) return edge;
  // The ring's middle half its width inside the edge.
  return (
    edge +
    `<path class="hint" d="${polygon(insetHexagon(pitchOct, HINT_STROKE / 2))}" fill="none" stroke="${HINT_COLOUR}" stroke-width="${HINT_STROKE}"/>`
  );
}

/** A hexagon's corners about its centre drawn in by `inset` units on every side. */
const insetHexagon = (pitchOct: Hexes, inset: number) => {
  const k = 1 - (2 * inset) / pitchOct.hexWidth;
  return pitchOct.hexagon.map((c) => ({ x: k * c.x, y: k * c.y }));
};

/**
 * A marked hexagon's drawing about its centre, over its drawing: dimmed, its
 * face (the pressed fill when pressed) hides all but DIMMED_OPACITY of it;
 * pressed, the pressed fill tints it and the heavier outline goes round it;
 * chosen (the NoteComb's, tapped for a strum), an outline of the set
 * string's brown, under a pressed one; hinted, the hint's ring inside it.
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
 * A pitch class's button drawer for the letters or the large heads, from the
 * pack: what the face takes from the pack and the key is worked out once, and
 * each button is drawn about its hexagon's centre, upright.
 */
export function buttonDrawer(pitchOct: Hexes, notation: Notation, face: "letters" | "heads", key: Key) {
  const heads = Array.from({ length: 12 }, (_, pc) => resolveHead(notation, pc, "crotchet"));
  const oneColour = new Set(heads.map((h) => h.color.toLowerCase())).size === 1;
  const allDiffer = new Set(heads.map((h) => `${h.shape} ${h.hollow} ${h.color.toLowerCase()}`)).size === 12;
  const letters = touchLetters(key);
  const w = pitchOct.hexWidth;
  return (pc: number): string => {
    if (face === "letters") {
      const { color, hollow } = oneColour ? KITE_SEQUENCE[pc] : heads[pc];
      const inset = LETTER_INSET + (hollow ? LETTER_OUTLINE / 2 : 0);
      // Two letters, as G#, fit across the hexagon.
      const size = 0.38 * w;
      return (
        `<path class="colour" d="${polygon(insetHexagon(pitchOct, inset))}" ` +
        (hollow ? `fill="#ffffff" stroke="${color}" stroke-width="${LETTER_OUTLINE}"/>` : `fill="${color}"/>`) +
        letter(letters[pc], 0, 0.35 * size, size, !hollow && dark(color) ? "#ffffff" : "#000000", "middle")
      );
    }
    const shape = notation.shapes[heads[pc].shape];
    // With its letter over it, the head a little smaller and lower.
    const [k, y] = allDiffer ? [1, 0] : [0.75, 0.12 * w];
    const scale = k * Math.min((LARGE_HEAD * w) / shape.naturalHeight, (LARGE_HEAD_WIDTH * w) / shape.naturalWidth);
    return (
      head(notation, heads[pc], 0, y, scale) + (allDiffer ? "" : letter(letters[pc], 0, -0.24 * w, 0.2 * w, "#000000", "middle"))
    );
  };
}

/** The PitchOct drawn as one self-contained SVG, with room around it for a pressed outline. */
export function svgOf(pitchOct: Pick<PitchOct, "width" | "height">, defs: string, drawn: string[]): string {
  const margin = PRESSED_STROKE / 2;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(-margin)} ${n(-margin)} ` +
    `${n(pitchOct.width + 2 * margin)} ${n(pitchOct.height + 2 * margin)}">` +
    defs +
    drawn.join("") +
    "</svg>"
  );
}

/** The set string's fill, the octave chosen. */
export const SET_FILL = "#6f5a3a";
/** How much of a pressed button's drawing the pressed fill over it hides. */
const PRESSED_TINT = 0.5;
/** The octave mark's half width, as a share of a button's width. */
const MARK = 0.1;

/** The grey of the octaves' numbers behind the strum line. */
const BEHIND_FILL = "#b0b0b0";
/** The outline of a string refused, touched where the octave is automatic. */
const REFUSED_COLOUR = "#d32f2f";

/** An octave's number, by its C. */
const octaveNumber = (lowest: number) => String(Math.floor(lowest / 12) - 1);

/**
 * A string's cell in its own units: round, its fill, and its octave's number;
 * the strum line (`behind` given) each octave's number in grey where its string would stand.
 */
function stringCell(
  s: PitchOct["strings"][number],
  behind: PitchOct["behind"],
  fill: string,
  numberFill: string,
  pressed: boolean,
  hinted: boolean,
): string {
  const { width: w, height: h } = s;
  const radius = Math.min(w, h) / 2;
  const size = 0.45 * Math.min(w, h);
  const numbers = behind
    ? behind.map((b) => letter(octaveNumber(b.lowest), b.x - s.x, h / 2 + 0.35 * size, size, BEHIND_FILL, "middle"))
    : [letter(octaveNumber(s.lowest), w / 2, h / 2 + 0.35 * size, size, numberFill, "middle")];
  return cellFace(w, h, fill, radius) + numbers.join("") + cellEdge(w, h, pressed, hinted, radius);
}

/** A cell's drawing in its place, by its id: a pitch class, about its hexagon's centre, or string-<its C>, from its top left. */
const placed = (id: string, cell: Point, drawing: string) =>
  `<g id="pitch-oct-${id}" transform="translate(${n(cell.x)} ${n(cell.y)})">${drawing}</g>`;

/**
 * The PitchOct drawn as one SVG from the pack: pale hexagons with white seams
 * and no outline, their buttons in a face. Heads on a staff (session 98):
 * one staff of the pack across the whole face, every line of the score's
 * staff at its height, unbroken through the seams, and each pitch class's
 * crotchet head at its pitch's height (pitchOctWritten) with the ledgers the
 * pack gives it, as the score draws them; letters, upright, the pitch class's
 * letter spelled once from the key on a hexagon of the head's colour, filled
 * for a solid head and outlined for a hollow one, or of KITE_SEQUENCE's where
 * the pack's heads have one colour; or large heads, the head centred and
 * sized to the hexagon's inside, with its letter over it unless the pack's
 * twelve heads all differ; neither of these two with staff lines. Each cell
 * of a string is round, named by its octave's number, or the strum line one
 * long round band a string high, never a thin line a staff's could be taken
 * for, with each octave's number grey behind it; the octave mark is a small
 * triangle under the seam where B meets C.
 * The drawing stands: what is pressed, set, ringed or dimmed is drawn over it
 * by pitchOctMarks.
 */
export function pitchOctSvg(pitchOct: PitchOct, notation: Notation, face: TouchFace, options: { key: Key }): string {
  const faces = pitchOct.buttons.map((b) => hexFace(pitchOct, b, b.pitchClass));
  const staff = face === "staff" ? staffFace(pitchOct, notation) : undefined;
  const draw = face === "staff" ? undefined : buttonDrawer(pitchOct, notation, face, options.key);
  const buttons = pitchOct.buttons.map((b) =>
    placed(String(b.pitchClass), b, staff ? staff.button(b.pitchClass, b.y) : draw!(b.pitchClass)),
  );
  const strings = pitchOct.strings.map((s) =>
    placed(`string-${s.lowest}`, s, stringCell(s, pitchOct.behind, FACE.even, "#000000", false, false)),
  );
  const m = MARK * pitchOct.hexWidth;
  const mark =
    `<g id="pitch-oct-mark" transform="translate(${n(pitchOct.mark.x)} ${n(pitchOct.mark.y)})">` +
    `<path class="mark" d="M ${n(-m)} ${n(m)} L ${n(m)} ${n(m)} L 0 ${n(-m)} Z" fill="#000000"/></g>`;
  // The hexagons, then the staff's lines over their seams, then each button's drawing.
  return svgOf(pitchOct, "", [`<g class="faces">${faces.join("")}${staff?.lines ?? ""}</g>`, ...buttons, ...strings, mark]);
}

/**
 * What is pressed, set, ringed or dimmed on the PitchOct, alone, as one SVG of
 * pitchOctSvg's frame to be drawn over its drawing; a cell with no mark is not
 * drawn. A pressed button has the pressed fill over its drawing and the
 * heavier outline; a pressed string the pressed fill and the heavier outline;
 * the set string, the octave chosen, a dark fill on every cell of it, its
 * number in white; a dimmed button its face over its drawing, so the drawing
 * shows faint. The hint, a written pitch, rings its pitch class's button and
 * every cell of the string whose octave holds it, where one does; a string
 * ringed alone rings every cell of it and no button. A refused string, touched
 * where the octave is automatic, has every cell of it outlined in red.
 */
export function pitchOctMarks(
  pitchOct: PitchOct,
  options: {
    pressed?: { pitchClasses?: number[]; strings?: number[] };
    hint?: number;
    /** A string ringed with no button, by the C it starts on. */
    ringedString?: number;
    /** The set string, by the C it starts on. */
    set?: number;
    /** The pitch classes whose buttons are dimmed. */
    dimmed?: number[];
    /** A string refused, by the C it starts on: outlined in red. */
    refused?: number;
  },
): string {
  const pressedButtons = new Set(options.pressed?.pitchClasses ?? []);
  const pressedStrings = new Set(options.pressed?.strings ?? []);
  const dimmed = new Set(options.dimmed ?? []);
  const { hint, ringedString, refused } = options;
  const buttons = pitchOct.buttons.flatMap((b) => {
    const pc = b.pitchClass;
    const [pressed, hinted, dim] = [pressedButtons.has(pc), hint !== undefined && pitchClass(hint) === pc, dimmed.has(pc)];
    if (!pressed && !hinted && !dim) return [];
    return [placed(String(pc), b, hexMark(pitchOct, pc, { pressed, hinted, dim }))];
  });
  const strings = pitchOct.strings.flatMap((s) => {
    const pressed = pressedStrings.has(s.lowest);
    const set = options.set === s.lowest;
    const hinted = (hint !== undefined && hint >= s.lowest && hint < s.lowest + 12) || ringedString === s.lowest;
    const refusedHere = refused === s.lowest;
    if (!pressed && !set && !hinted && !refusedHere) return [];
    const radius = Math.min(s.width, s.height) / 2;
    const drawing =
      pressed || set
        ? stringCell(s, pitchOct.behind, pressed ? PRESSED_FILL : SET_FILL, pressed ? "#000000" : "#ffffff", pressed, hinted)
        : hinted
          ? cellEdge(s.width, s.height, false, true, radius)
          : "";
    const red = refusedHere
      ? `<rect class="refused" x="0" y="0" width="${n(s.width)}" height="${n(s.height)}" rx="${n(radius)}" fill="none" ` +
        `stroke="${REFUSED_COLOUR}" stroke-width="${PRESSED_STROKE}"/>`
      : "";
    return [placed(`string-${s.lowest}`, s, drawing + red)];
  });
  return svgOf(pitchOct, "", [...buttons, ...strings]);
}

