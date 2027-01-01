// The NoteComb (Touch on the screen): the operator's answer of 2026-12-10 to
// Touch's twelve buttons over octave strings, whose face showed G# to G while
// an octave string ran C to B.
// Thirty hexagons, each one real pitch, in five fixed rows on one staff: a
// semitone a step along a row and a tritone a row, so the same note an octave
// up is two rows straight up the honeycomb. No octave strings, no scrolling,
// no lockout; a note is struck by a tap, or plucked by pulling it.
// Pitches are written MIDI numbers (60 is middle C).
import type { Key } from "../music/phrase";
import type { Notation } from "../pack/notation";
import { PRESSED_STROKE } from "./keyboard";
import {
  buttonDrawer,
  hexFace,
  hexMark,
  n,
  polygonDistance,
  REACH,
  SEAM,
  SET_FILL,
  staffHead,
  staffLine,
  type TouchFace,
} from "./touch";

/** The NoteComb's default lowest note, F#3: its rows F#3-B3, C4-F4, F#4-B4, C5-F5 and F#5-B5. */
export const NOTE_COMB_LOWEST = 54;

/**
 * The honeycomb's tilt, the same for every pack: each step right along a row
 * climbs one semitone's height and two rows climb twelve, which with regular
 * hexagons fixes it (12 tan θ = 3 / √3, about 8.2°).
 */
const TILT = Math.atan(Math.sqrt(3) / 12);
const ROWS = 5;
const COLUMNS = 6;

const pitchClass = (midi: number) => ((midi % 12) + 12) % 12;

/** A point in the NoteComb's units, y growing downwards. */
interface Point {
  x: number;
  y: number;
}

/** The NoteComb laid out: its thirty hexagons in a box `width` by `height`. */
export interface NoteComb {
  width: number;
  height: number;
  /** A hexagon's width, flat side to flat side. */
  hexWidth: number;
  /** A semitone's height: what each step right along a row climbs. */
  semitone: number;
  /** A hexagon's six corners about its centre, the same for every one: pointed at top and bottom, tilted. */
  hexagon: Point[];
  /** Each hexagon by its centre and its written pitch, bottom row first, left to right. */
  cells: (Point & { pitch: number })[];
  /** The lowest pitch, a C or an F#. */
  lowest: number;
  /**
   * The y of the lowest pitch's own height: a pitch p stands at
   * `base - (p - lowest) * semitone`, a quarter of a semitone under its
   * hexagon's centre in a row that starts on C and over it in one on F#.
   */
  base: number;
}

/** A point of the untilted honeycomb (y up, a hexagon one wide) turned by the tilt, y growing downwards. */
const tilted = (x: number, y: number): Point => ({
  x: x * Math.cos(TILT) - y * Math.sin(TILT),
  y: -(x * Math.sin(TILT) + y * Math.cos(TILT)),
});

/**
 * The NoteComb fitted to a width: thirty regular hexagons, pointed at top and
 * bottom, in five rows of six from `lowest` (any C or F#), a semitone a step
 * along a row and a tritone a row; a row that starts on F# half a hexagon left
 * of one that starts on C. The honeycomb is tilted so each step right climbs
 * one semitone's height and two rows exactly twelve; the right three columns
 * stand SEAM further right, a guide for the thumbs. The height is the five
 * rows' alone.
 */
export function noteCombLayout(width: number, lowest: number = NOTE_COMB_LOWEST): NoteComb {
  if (pitchClass(lowest) !== 0 && pitchClass(lowest) !== 6) {
    throw new RangeError(`The NoteComb's lowest note is a C or an F#, not ${lowest}.`);
  }
  // The honeycomb a hexagon wide, untilted: row r's hexagon i at (i + its offset, 3/2 of a side per row).
  const s = 1 / Math.sqrt(3);
  const corners = [30, 90, 150, 210, 270, 330].map((a) => tilted(s * Math.cos((a * Math.PI) / 180), s * Math.sin((a * Math.PI) / 180)));
  const offset = (r: number) => (pitchClass(lowest + 6 * r) === 0 ? 1 / 2 : 0);
  const units = Array.from({ length: ROWS }, (_, r) =>
    Array.from({ length: COLUMNS }, (_, i) => {
      const centre = tilted(i + offset(r), r * 1.5 * s);
      return { pitch: lowest + 6 * r + i, x: centre.x + (i >= COLUMNS / 2 ? SEAM : 0), y: centre.y };
    }),
  ).flat();
  const all = units.flatMap((c) => corners.map((k) => ({ x: c.x + k.x, y: c.y + k.y })));
  const [left, top] = [Math.min(...all.map((p) => p.x)), Math.min(...all.map((p) => p.y))];
  const w = width / (Math.max(...all.map((p) => p.x)) - left);
  const cells = units.map((c) => ({ pitch: c.pitch, x: (c.x - left) * w, y: (c.y - top) * w }));
  const semitone = w * Math.sin(TILT);
  return {
    width,
    height: (Math.max(...all.map((p) => p.y)) - top) * w,
    hexWidth: w,
    semitone,
    hexagon: corners.map((k) => ({ x: k.x * w, y: k.y * w })),
    cells,
    lowest,
    // A centre stands its row's offset less a quarter of a semitone over its pitch's height: a quarter over in a row on C, under in one on F#.
    base: cells[0].y + (offset(0) - 1 / 4) * semitone,
  };
}

/**
 * The pitch of the hexagon a point is in, or of the nearest within a quarter
 * of a hexagon's width of it (so a point in a seam, or just outside the face,
 * gives the nearer), or undefined for a point farther from every one, or whose
 * x or y is not a number.
 */
export function noteCombAt(comb: NoteComb, point: Point): number | undefined {
  if (Number.isNaN(point.x) || Number.isNaN(point.y)) return undefined;
  let nearest: number | undefined;
  let best = REACH * comb.hexWidth;
  for (const cell of comb.cells) {
    const d = polygonDistance(
      comb.hexagon.map((k) => ({ x: cell.x + k.x, y: cell.y + k.y })),
      point,
    );
    if (d < best) [nearest, best] = [cell.pitch, d];
    if (d === 0) break;
  }
  return nearest;
}

// ---- The NoteComb drawn -----------------------------------------------------

/** How far a touch is pulled before its note sounds, in points (the orchestrator's suggestion, a question on Demo 14's form). */
export const NOTE_COMB_PULL = 12;
/** The pull's line, thin as it starts and thickest at the pull's distance. */
const PULL_STROKE = { from: 2, to: 6 } as const;

/** A hexagon's drawing in its place, about its centre, by its pitch. */
const placed = (cell: NoteComb["cells"][number], drawing: string) =>
  `<g id="note-comb-${cell.pitch}" transform="translate(${n(cell.x)} ${n(cell.y)})">${drawing}</g>`;

/** The y of a written pitch's own height on the face. */
const heightOf = (comb: NoteComb, midi: number) => comb.base - (midi - comb.lowest) * comb.semitone;

/**
 * The written pitches of the staff face's lines, lowest first: every line
 * group the face reaches, whole. A group is the pack's staff pattern in one
 * octave, and the face reaches it when its lines span any of the face's
 * pitches, so the group the lowest hexagon lies in is drawn down to its
 * lowest line, under the hexagons.
 */
function combLines(comb: NoteComb, notation: Notation): number[] {
  const pattern = notation.staff.semitonePattern;
  const [low, high] = [Math.min(...pattern), Math.max(...pattern)];
  const highest = Math.max(...comb.cells.map((c) => c.pitch));
  const lines: number[] = [];
  for (let octave = 60 + 12 * Math.ceil((comb.lowest - 60 - high) / 12); octave + low <= highest; octave += 12) {
    lines.push(...pattern.map((s) => octave + s));
  }
  return lines.sort((a, b) => a - b);
}

/**
 * The NoteComb's frame, its box with a margin round it for a pressed outline,
 * grown where the pack's lines lie beyond the hexagons, as one SVG of what is
 * drawn. In every face alike, so a change of face moves nothing.
 */
function combSvg(comb: NoteComb, notation: Notation | undefined, drawn: string[]): string {
  const ys = notation ? combLines(comb, notation).map((midi) => heightOf(comb, midi)) : [];
  const top = Math.min(0, ...ys);
  const bottom = Math.max(comb.height, ...ys);
  const margin = PRESSED_STROKE / 2;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(-margin)} ${n(top - margin)} ` +
    `${n(comb.width + 2 * margin)} ${n(bottom - top + 2 * margin)}">` +
    drawn.join("") +
    "</svg>"
  );
}

/**
 * The NoteComb drawn as one SVG from the pack: pale hexagons with white seams
 * and no outline, in one of Touch's three faces. Heads on a staff: every line
 * group of the staff the face reaches, whole, each line unbroken from edge to
 * edge (so the bottom row carries the lines an octave under the score's
 * staff, which the score does not draw, and the lowest of them may lie under
 * the hexagons, the frame grown to hold it), and each hexagon's crotchet head
 * at its pitch's own height on them with the ledgers the pack gives it, as
 * the score draws them. Letters and large heads as buttonDrawer draws them,
 * without staff lines, in the same frame. What is marked is drawn over it by
 * noteCombMarks.
 */
export function noteCombSvg(comb: NoteComb, notation: Notation, face: TouchFace, options: { key: Key }): string {
  const faces = comb.cells.map((c) => hexFace(comb, c, pitchClass(c.pitch)));
  let lines = "";
  let draw: (cell: NoteComb["cells"][number]) => string;
  if (face === "staff") {
    const { midpoint } = notation.staff;
    const u = comb.semitone;
    // The height of a semitone over the staff's middle (on a grid where middle C is 0).
    const y = (semitone: number) => heightOf(comb, semitone + midpoint + 60);
    lines = combLines(comb, notation)
      .map((midi) => staffLine(comb.width, heightOf(comb, midi), u))
      .join("");
    draw = (c) => staffHead(notation, c.pitch, u, (s) => y(s) - c.y);
  } else {
    const button = buttonDrawer(comb, notation, face, options.key);
    draw = (c) => button(pitchClass(c.pitch));
  }
  // The hexagons, then the staff's lines over their seams, then each hexagon's drawing.
  return combSvg(comb, notation, [`<g class="faces">${faces.join("")}${lines}</g>`, ...comb.cells.map((c) => placed(c, draw(c)))]);
}

/**
 * What is marked on the NoteComb, alone, as one SVG of noteCombSvg's frame
 * for the pack given (the layout's box with its margin when none is) to
 * be drawn over its drawing; a hexagon with no mark is not drawn. Pressed and
 * chosen pitches (a chosen note is one tapped for a strum), the hint, one
 * pitch, ringing its own hexagon and nothing when it lies outside the face,
 * and dimmed pitches, each its own hexagon, as hexMark draws them; and a
 * pull, a short line from where a touch landed to where it is
 * now, round-ended in the set string's brown so that it is not taken for a
 * line of the staff, thickening as it nears the pull's distance.
 */
export function noteCombMarks(
  comb: NoteComb,
  options: {
    pressed?: number[];
    chosen?: number[];
    hint?: number;
    /** The pitches whose hexagons are dimmed. */
    dimmed?: number[];
    pull?: { from: Point; to: Point };
    /** The pack noteCombSvg draws the NoteComb with, whose frame the marks share. */
    notation?: Notation;
  },
): string {
  const pressed = new Set(options.pressed ?? []);
  const chosen = new Set(options.chosen ?? []);
  const dimmed = new Set(options.dimmed ?? []);
  const cells = comb.cells.flatMap((c) => {
    const mark = { pressed: pressed.has(c.pitch), chosen: chosen.has(c.pitch), hinted: options.hint === c.pitch, dim: dimmed.has(c.pitch) };
    if (!Object.values(mark).some(Boolean)) return [];
    return [placed(c, hexMark(comb, pitchClass(c.pitch), mark))];
  });
  const { pull } = options;
  if (!pull) return combSvg(comb, options.notation, cells);
  const share = Math.min(1, Math.hypot(pull.to.x - pull.from.x, pull.to.y - pull.from.y) / NOTE_COMB_PULL);
  const line =
    `<line class="pull" x1="${n(pull.from.x)}" y1="${n(pull.from.y)}" x2="${n(pull.to.x)}" y2="${n(pull.to.y)}" ` +
    `stroke="${SET_FILL}" stroke-width="${n(PULL_STROKE.from + share * (PULL_STROKE.to - PULL_STROKE.from))}" stroke-linecap="round"/>`;
  return combSvg(comb, options.notation, [...cells, line]);
}
