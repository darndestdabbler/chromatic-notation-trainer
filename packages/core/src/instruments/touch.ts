// The touch instrument, the guiano: the operator's instrument (2026-12-06),
// played on the screen, not a piano keyboard. Twelve buttons of the pitch
// classes and octave strings: the buttons pick the note's name and a string
// its octave, as a head gives the pitch class and the staff the octave. Since
// the consultation of 2026-12-07 it is played with two thumbs, six buttons to
// a thumb, in one of two layouts to be compared on the phone; they replaced
// session 82's grid.
// Pitches are written MIDI numbers (60 is middle C).
//
// The buttons are drawn from the pack in one of three faces (the mockup's
// frames 3 to 8): heads on a staff, letters, and large heads. Each button and
// string is a `<g>` moved to its place, its drawing in its own units, so a
// drawing is the same wherever it is.
import type { Key } from "../music/phrase";
import type { Notation } from "../pack/notation";
import { quarterNoteScene, resolveHead, type ResolvedHead } from "../notation/scene";
import { KEY_COLOURS, PRESSED_STROKE } from "./keyboard";

/** The gap that splits the buttons six and six, as a share of a button's width. */
const GAP = 1 / 4;
/** How far from a button or string a touch still reaches it, as a share of a button's width. */
const REACH = 1 / 4;

const pitchClass = (midi: number) => ((midi % 12) + 12) % 12;

// ---- The guiano laid out ----------------------------------------------------

/** The default strings, each by the C it starts on: C3-B3 to C6-B6 (the exercises reach C6). */
export const GUIANO_STRINGS: readonly number[] = [48, 60, 72, 84];

/**
 * The two layouts for two thumbs (the operator's consultation of 2026-12-07),
 * to be compared on the phone: `loop`, the operator's hollow loop, and `rows`,
 * Sol's two rows of six.
 */
export type GuianoLayoutName = "loop" | "rows";

/**
 * Each layout's buttons by row, top first, as [column, pitch class] in button
 * widths, the gap counted in, and its width in button widths. In both the
 * twelve run in a loop, each beside the next and B beside C, the gap between
 * the left thumb's six and the right's.
 */
const LAYOUTS: Record<GuianoLayoutName, { width: number; rows: [number, number][][] }> = {
  // Along the top, from the right, E F, the gap, F# G G#; A and D# in the
  // middle row at the edges, the middle empty; along the bottom A# B, the gap,
  // C C# D. A column of strings on each outer edge, one button wide.
  loop: {
    width: 7 + GAP,
    rows: [
      [[1, 8], [2, 7], [3, 6], [4 + GAP, 5], [5 + GAP, 4]],
      [[1, 9], [5 + GAP, 3]],
      [[1, 10], [2, 11], [3 + GAP, 0], [4 + GAP, 1], [5 + GAP, 2]],
    ],
  },
  // C C# D, the gap, D# E F along the top; B A# A, the gap, G# G F# beneath
  // them; a row of strings beneath those.
  rows: {
    width: 6 + GAP,
    rows: [
      [[0, 0], [1, 1], [2, 2], [3 + GAP, 3], [4 + GAP, 4], [5 + GAP, 5]],
      [[0, 11], [1, 10], [2, 9], [3 + GAP, 8], [4 + GAP, 7], [5 + GAP, 6]],
    ],
  },
};

/** A cell of the guiano, in the box's units, y growing downwards. */
interface Cell {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The guiano laid out: its twelve buttons, its strings and the octave mark. */
export interface Guiano {
  buttons: (Cell & { pitchClass: number })[];
  /** Each cell of a string by the C it starts on; in the loop each string has two, one on each edge. */
  strings: (Cell & { lowest: number })[];
  /** The octave mark's place, at the meeting of B and C, where the next octave begins. */
  mark: { x: number; y: number };
}

/**
 * The guiano fitted to a box in a layout: `loop`, three rows of buttons round
 * an empty middle, with a column of strings on each outer edge, the same
 * strings in both, the lowest at the bottom; or `rows`, two rows of six
 * buttons over a row of strings, the lowest at the left. One string for each
 * C given.
 */
export function guianoLayout(
  box: { width: number; height: number },
  layout: GuianoLayoutName,
  strings: readonly number[] = GUIANO_STRINGS,
): Guiano {
  const { width: columns, rows } = LAYOUTS[layout];
  const w = box.width / columns;
  const h = box.height / (layout === "loop" ? rows.length : rows.length + 1);
  const buttons = rows.flatMap((row, r) =>
    row.map(([column, pitchClass]) => ({ pitchClass, x: column * w, y: r * h, width: w, height: h })),
  );
  const sorted = [...strings].sort((a, b) => a - b);
  const placed =
    layout === "loop"
      ? [0, box.width - w].flatMap((x) => {
          const height = box.height / sorted.length;
          return sorted.map((lowest, i) => ({ lowest, x, y: (sorted.length - 1 - i) * height, width: w, height }));
        })
      : sorted.map((lowest, i) => {
          const width = box.width / sorted.length;
          return { lowest, x: i * width, y: 2 * h, width, height: h };
        });
  const b = buttons.find((c) => c.pitchClass === 11)!;
  const c = buttons.find((c) => c.pitchClass === 0)!;
  // In the loop B faces C across the gap; in the rows B lies under C.
  const mark = layout === "loop" ? { x: (b.x + b.width + c.x) / 2, y: b.y + h / 2 } : { x: c.x + w / 2, y: b.y };
  return { buttons, strings: placed, mark };
}

/** How far a point lies from a cell: 0 inside it. */
const distance = (c: Cell, p: { x: number; y: number }) =>
  Math.hypot(Math.max(c.x - p.x, 0, p.x - (c.x + c.width)), Math.max(c.y - p.y, 0, p.y - (c.y + c.height)));

/**
 * The button or the string a point is in, or the nearest within a quarter of a
 * button's width of it, or undefined for a point farther from every one.
 */
export function guianoAt(
  guiano: Guiano,
  point: { x: number; y: number },
): { pitchClass: number } | { string: number } | undefined {
  let nearest: Guiano["buttons"][number] | Guiano["strings"][number] | undefined;
  let best = REACH * guiano.buttons[0].width;
  for (const cell of [...guiano.buttons, ...guiano.strings]) {
    const d = distance(cell, point);
    if (d < best) [nearest, best] = [cell, d];
    if (d === 0) break;
  }
  if (!nearest) return undefined;
  return "pitchClass" in nearest ? { pitchClass: nearest.pitchClass } : { string: nearest.lowest };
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

/**
 * The window of a slice of the staff, in semitones from its lowest one (C
 * for the octave's lower six, F sharp for its upper six): room under and
 * over the six for a head, as the mockup draws it.
 */
export const SLICE_WINDOW = [-3, 8] as const;

/** A button's face in each row, the lower row darker, as the mockup's. */
const FACE = { even: "#ececec", odd: "#ffffff" } as const;
const OUTLINE = "#8d8d8d";
const PRESSED_FILL = "#bbdefb";
/** A dimmed button's drawing, over its face, under its outline. */
const DIMMED_OPACITY = 0.3;
const HINT_COLOUR = "#ffd54f";
const HINT_STROKE = 5;
/** A button's corner, as a share of its width. */
const CORNER = 0.12;
/** The staff's lines and ledgers in staff spaces, a ledger's length in head widths, as svg.ts draws them. */
const STAFF_LINE_SPACES = 0.1;
const LEDGER_SPACES = 0.2;
const LEDGER_LENGTH_HEADS = 1.5;
/** A large head's height as a share of its button's, and its width at most. */
const LARGE_HEAD = 0.6;
const LARGE_HEAD_WIDTH = 0.8;
/** The letters' outline on a hollow head's button, and how far a letter's colour is inset from the button's edge. */
const LETTER_OUTLINE = 4;
const LETTER_INSET = 3;

const SHARPS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const FLATS = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];

const n = (value: number) => String(Math.round(value * 1000) / 1000);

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

/**
 * A pitch class on its slice of the staff, in a button `width` by `height`:
 * the staff's lines in the slice's window (the staff repeating by the
 * octave, so the slice is the same in every octave), the ledgers its head
 * takes, and the head at its own height.
 */
function onStaff(notation: Notation, pc: number, width: number, height: number): string {
  const { semitonePattern, midpoint, semitonesPerStaffSpace: space } = notation.staff;
  const [below, above] = SLICE_WINDOW;
  const top = (pc < 6 ? 0 : 6) + above;
  const perSemitone = height / (above - below);
  const y = (semitone: number) => (top - semitone) * perSemitone;
  const parts: string[] = [];
  for (let octave = -1; octave <= 1; octave++) {
    for (const s of semitonePattern) {
      const semitone = s + 12 * octave;
      if (semitone > top - (above - below) && semitone < top) {
        parts.push(hLine("line", 0, width, y(semitone), STAFF_LINE_SPACES * space * perSemitone));
      }
    }
  }
  // The scene of the pitch class in middle C's octave, whose grid semitone is the pitch class itself.
  const scene = quarterNoteScene(notation, 60 + pc);
  const shape = notation.shapes[scene.head.shape];
  const scale = (shape.semitoneHeight / shape.naturalHeight) * perSemitone;
  const ledgerHalf = (shape.naturalWidth * scale * LEDGER_LENGTH_HEADS) / 2;
  for (const ledger of scene.ledgers) {
    parts.push(
      hLine("ledger", width / 2 - ledgerHalf, width / 2 + ledgerHalf, y(ledger + midpoint), LEDGER_SPACES * space * perSemitone),
    );
  }
  parts.push(head(notation, scene.head, width / 2, y(scene.head.y + midpoint), scale));
  return parts.join("");
}

/** A letter centred at (x, y), its size in units. */
const letter = (text: string, x: number, y: number, size: number, fill: string, anchor: "middle" | "start") =>
  `<text class="letter" x="${n(x)}" y="${n(y)}" font-family="sans-serif" font-size="${n(size)}" font-weight="600" ` +
  `text-anchor="${anchor}" fill="${fill}">${text}</text>`;

/** A cell's face, `width` by `height` in its own units, its corners `radius`. */
const cellFace = (w: number, h: number, fill: string, radius = CORNER * w) =>
  `<rect x="0" y="0" width="${n(w)}" height="${n(h)}" rx="${n(radius)}" fill="${fill}"/>`;

/** A cell's outline over its drawing, heavier when pressed, and the hint's ring inside it. */
function cellEdge(w: number, h: number, pressed: boolean, hinted: boolean, radius = CORNER * w): string {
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

/**
 * A pitch class's button drawer for a face, from the pack: what the face takes
 * from the pack and the key is worked out once, and each button is drawn in
 * its own units, `clip` naming the clip a staff's slice is cut to.
 */
function buttonDrawer(notation: Notation, face: TouchFace, key: Key, clip: string) {
  const heads = Array.from({ length: 12 }, (_, pc) => resolveHead(notation, pc, "crotchet"));
  const oneColour = new Set(heads.map((h) => h.color.toLowerCase())).size === 1;
  const allDiffer = new Set(heads.map((h) => `${h.shape} ${h.hollow} ${h.color.toLowerCase()}`)).size === 12;
  const letters = touchLetters(key);
  return (pc: number, w: number, h: number, pressed: boolean, hinted: boolean, dimmed: boolean): string => {
    const parts: string[] = [];
    if (face === "staff") {
      parts.push(`<g clip-path="url(#${clip})">${onStaff(notation, pc, w, h)}</g>`);
    } else if (face === "letters") {
      const { color, hollow } = oneColour ? KITE_SEQUENCE[pc] : heads[pc];
      const inset = LETTER_INSET + (hollow ? LETTER_OUTLINE / 2 : 0);
      // Two letters, as G#, fit across the button.
      const size = Math.min(0.45 * h, 0.42 * w);
      parts.push(
        `<rect class="colour" x="${n(inset)}" y="${n(inset)}" width="${n(w - 2 * inset)}" height="${n(h - 2 * inset)}" ` +
          `rx="${n(CORNER * w)}" ` +
          (hollow ? `fill="#ffffff" stroke="${color}" stroke-width="${LETTER_OUTLINE}"/>` : `fill="${color}"/>`),
        letter(letters[pc], w / 2, h / 2 + 0.35 * size, size, !hollow && dark(color) ? "#ffffff" : "#000000", "middle"),
      );
    } else {
      const shape = notation.shapes[heads[pc].shape];
      const scale = Math.min((LARGE_HEAD * h) / shape.naturalHeight, (LARGE_HEAD_WIDTH * w) / shape.naturalWidth);
      parts.push(head(notation, heads[pc], w / 2, h / 2, scale));
      if (!allDiffer) parts.push(letter(letters[pc], 0.08 * w, 0.28 * h, 0.24 * h, "#000000", "start"));
    }
    const drawing = dimmed ? `<g opacity="${DIMMED_OPACITY}">${parts.join("")}</g>` : parts.join("");
    return cellFace(w, h, pressed ? PRESSED_FILL : pc % 2 === 0 ? FACE.even : FACE.odd) + drawing + cellEdge(w, h, pressed, hinted);
  };
}

/** One clip in a button's own units, for a staff's slices: the buttons share one size. */
const clipFor = (face: TouchFace, id: string, button: { width: number; height: number } | undefined) =>
  face === "staff" && button
    ? `<defs><clipPath id="${id}"><rect x="0" y="0" width="${n(button.width)}" height="${n(button.height)}" ` +
      `rx="${n(CORNER * button.width)}"/></clipPath></defs>`
    : "";

/** Cells drawn in their places as one self-contained SVG, with room around them for a pressed outline. */
function svgOf(cells: Cell[], defs: string, drawn: string[]): string {
  const margin = PRESSED_STROKE / 2;
  const width = Math.max(0, ...cells.map((c) => c.x + c.width)) + 2 * margin;
  const height = Math.max(0, ...cells.map((c) => c.y + c.height)) + 2 * margin;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(-margin)} ${n(-margin)} ${n(width)} ${n(height)}">` +
    defs +
    drawn.join("") +
    "</svg>"
  );
}

/** The set string's fill, the octave chosen. */
const SET_FILL = "#6f5a3a";
/** The octave mark's half width, as a share of a button's width. */
const MARK = 0.1;

/**
 * The guiano drawn as one SVG from the pack, its buttons in a face: heads on
 * a staff, each pitch class's crotchet head at its height on one of two
 * slices of the staff that stand still (the octave's lower six semitones and
 * its upper six); letters, the pitch class's letter spelled once from the key
 * on a button of the head's colour, filled for a solid head and outlined for
 * a hollow one, or of KITE_SEQUENCE's where the pack's heads have one colour;
 * or large heads, the head alone, with its letter in a corner unless the
 * pack's twelve heads all differ. Each cell of a string is round, named by
 * its octave's number; the octave mark is a small triangle where B meets C.
 * A pressed button or string has the pressed fill and the heavier outline;
 * the set string, the octave chosen, a dark fill on every cell of it; a
 * dimmed button its drawing faint, its face and outline as they are. The
 * hint, a written pitch, rings its pitch class's button and every cell of
 * the string whose octave holds it, where one does.
 */
export function guianoSvg(
  guiano: Guiano,
  notation: Notation,
  face: TouchFace,
  options: {
    key: Key;
    pressed?: { pitchClasses?: number[]; strings?: number[] };
    hint?: number;
    /** The set string, by the C it starts on. */
    set?: number;
    /** The pitch classes whose buttons are dimmed. */
    dimmed?: number[];
  },
): string {
  const draw = buttonDrawer(notation, face, options.key, "guiano-button");
  const pressedButtons = new Set(options.pressed?.pitchClasses ?? []);
  const pressedStrings = new Set(options.pressed?.strings ?? []);
  const dimmed = new Set(options.dimmed ?? []);
  const hint = options.hint;
  const buttons = guiano.buttons.map(
    (b) =>
      `<g id="guiano-${b.pitchClass}" transform="translate(${n(b.x)} ${n(b.y)})">` +
      draw(
        b.pitchClass,
        b.width,
        b.height,
        pressedButtons.has(b.pitchClass),
        hint !== undefined && pitchClass(hint) === b.pitchClass,
        dimmed.has(b.pitchClass),
      ) +
      "</g>",
  );
  const strings = guiano.strings.map((s) => {
    const { width: w, height: h } = s;
    const radius = Math.min(w, h) / 2;
    const pressed = pressedStrings.has(s.lowest);
    const set = options.set === s.lowest;
    const hinted = hint !== undefined && hint >= s.lowest && hint < s.lowest + 12;
    const size = 0.45 * Math.min(w, h);
    return (
      `<g id="guiano-string-${s.lowest}" transform="translate(${n(s.x)} ${n(s.y)})">` +
      cellFace(w, h, pressed ? PRESSED_FILL : set ? SET_FILL : FACE.even, radius) +
      letter(String(Math.floor(s.lowest / 12) - 1), w / 2, h / 2 + 0.35 * size, size, set && !pressed ? "#ffffff" : "#000000", "middle") +
      cellEdge(w, h, pressed, hinted, radius) +
      "</g>"
    );
  });
  const m = MARK * guiano.buttons[0].width;
  const mark =
    `<g id="guiano-mark" transform="translate(${n(guiano.mark.x)} ${n(guiano.mark.y)})">` +
    `<path class="mark" d="M ${n(-m)} ${n(m)} L ${n(m)} ${n(m)} L 0 ${n(-m)} Z" fill="#000000"/></g>`;
  return svgOf([...guiano.buttons, ...guiano.strings], clipFor(face, "guiano-button", guiano.buttons[0]), [
    ...buttons,
    ...strings,
    mark,
  ]);
}

