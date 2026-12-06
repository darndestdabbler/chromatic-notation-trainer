// The touch instrument: an instrument played on the screen, not a piano
// keyboard, and one layout whatever it shows. Two rows of buttons in whole
// tones: the octave's even semitones (C D E F# G# A#) in the lower row, one
// to a column, and its odd ones (C# D# F G A B) in the upper row, each half a
// button along to the right of the even semitone below it, so every major
// scale is the same shape in every key. The octaves are set apart by a space
// four times the usual before each C and the C sharp over it, and by nothing
// else. Pitches are written MIDI numbers (60 is middle C).
//
// The buttons are drawn from the pack in one of three faces (the mockup's
// frames 3 to 8): heads on a staff, letters, and large heads. Each button is
// a `<g id="touch-<midi>">` moved to its place, its drawing in its own
// units, so a button's drawing is the same wherever it is.
import type { PitchRange } from "../curriculum/generator";
import type { Key } from "../music/phrase";
import type { Notation } from "../pack/notation";
import { quarterNoteScene, resolveHead, type ResolvedHead } from "../notation/scene";
import { KEY_COLOURS, PRESSED_STROKE } from "./keyboard";

/** The usual space between two buttons, as a share of a button's width: 3 points to 58 (the mockup's). */
const GAP = 3 / 58;
/** The space before each C and the C sharp over it: four times the usual. */
const OCTAVE_GAP = 4 * GAP;

/** One button of the instrument, in the box's units, y growing downwards. */
export interface TouchButton {
  midi: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

const pitchClass = (midi: number) => ((midi % 12) + 12) % 12;

/**
 * The buttons of the range's pitches fitted to a box: the drawn buttons fill
 * its width, and the two rows, with the usual space between them, its
 * height. A range that is empty or not of whole pitches throws a RangeError.
 */
export function touchLayout(range: PitchRange, box: { width: number; height: number }): TouchButton[] {
  const { lowest, highest } = range;
  if (!Number.isInteger(lowest) || !Number.isInteger(highest) || lowest > highest) {
    throw new RangeError(`no pitches to lay out: ${lowest} to ${highest}`);
  }
  // Each pitch's left edge in button widths, from the column of the even semitone at or below the lowest.
  const left = new Map<number, number>();
  const first = lowest - (pitchClass(lowest) % 2);
  let column = 0;
  for (let even = first; even <= highest; even += 2) {
    if (even > first) column += 1 + (pitchClass(even) === 0 ? OCTAVE_GAP : GAP);
    if (even >= lowest) left.set(even, column);
    if (even + 1 >= lowest && even + 1 <= highest) left.set(even + 1, column + 0.5);
  }
  const edges = [...left.values()];
  const start = Math.min(...edges);
  const scale = box.width / (Math.max(...edges) + 1 - start);
  const rowGap = GAP * scale;
  const height = (box.height - rowGap) / 2;
  return [...left.entries()]
    .sort(([a], [b]) => a - b)
    .map(([midi, x]) => ({
      midi,
      x: (x - start) * scale,
      y: pitchClass(midi) % 2 === 0 ? height + rowGap : 0,
      width: scale,
      height,
    }));
}

/** The pitch of the button a point is in, or undefined for a point in a space or outside the buttons. */
export function touchButtonAt(buttons: TouchButton[], point: { x: number; y: number }): number | undefined {
  return buttons.find(
    (b) => point.x >= b.x && point.x < b.x + b.width && point.y >= b.y && point.y < b.y + b.height,
  )?.midi;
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

/**
 * The laid-out buttons drawn as one SVG in a face, from the pack: heads on
 * a staff, each pitch class's crotchet head at its height on one of two
 * slices of the staff that stand still (the octave's lower six semitones
 * and its upper six); letters, the pitch class's letter spelled once from
 * the key on a button of the head's colour, filled for a solid head and
 * outlined for a hollow one, or of KITE_SEQUENCE's where the pack's heads
 * have one colour; or large heads, the head alone, with its letter in a
 * corner unless the pack's twelve heads all differ. A pressed button has
 * the pressed fill behind it and a heavier outline, and the hint is ringed.
 */
export function touchSvg(
  buttons: TouchButton[],
  notation: Notation,
  face: TouchFace,
  options: { key: Key; pressed?: number[]; hint?: number },
): string {
  const heads = Array.from({ length: 12 }, (_, pc) => resolveHead(notation, pc, "crotchet"));
  const oneColour = new Set(heads.map((h) => h.color.toLowerCase())).size === 1;
  const allDiffer = new Set(heads.map((h) => `${h.shape} ${h.hollow} ${h.color.toLowerCase()}`)).size === 12;
  const letters = touchLetters(options.key);
  const pressed = new Set(options.pressed ?? []);

  const drawn = buttons.map((b) => {
    const pc = pitchClass(b.midi);
    const { width: w, height: h } = b;
    const radius = n(CORNER * w);
    const isPressed = pressed.has(b.midi);
    const parts = [
      `<rect x="0" y="0" width="${n(w)}" height="${n(h)}" rx="${radius}" ` +
        `fill="${isPressed ? PRESSED_FILL : pc % 2 === 0 ? FACE.even : FACE.odd}"/>`,
    ];
    if (face === "staff") {
      parts.push(`<g clip-path="url(#touch-button)">${onStaff(notation, pc, w, h)}</g>`);
    } else if (face === "letters") {
      const { color, hollow } = oneColour ? KITE_SEQUENCE[pc] : heads[pc];
      const inset = LETTER_INSET + (hollow ? LETTER_OUTLINE / 2 : 0);
      parts.push(
        `<rect class="colour" x="${n(inset)}" y="${n(inset)}" width="${n(w - 2 * inset)}" height="${n(h - 2 * inset)}" ` +
          `rx="${radius}" ` +
          (hollow ? `fill="#ffffff" stroke="${color}" stroke-width="${LETTER_OUTLINE}"/>` : `fill="${color}"/>`),
        letter(letters[pc], w / 2, h / 2 + 0.16 * h, 0.45 * h, !hollow && dark(color) ? "#ffffff" : "#000000", "middle"),
      );
    } else {
      const shape = notation.shapes[heads[pc].shape];
      const scale = Math.min((LARGE_HEAD * h) / shape.naturalHeight, (LARGE_HEAD_WIDTH * w) / shape.naturalWidth);
      parts.push(head(notation, heads[pc], w / 2, h / 2, scale));
      if (!allDiffer) parts.push(letter(letters[pc], 0.08 * w, 0.28 * h, 0.24 * h, "#000000", "start"));
    }
    parts.push(
      `<rect x="0" y="0" width="${n(w)}" height="${n(h)}" rx="${radius}" fill="none" ` +
        (isPressed
          ? `stroke="${KEY_COLOURS.pressed}" stroke-width="${PRESSED_STROKE}"/>`
          : `stroke="${OUTLINE}" stroke-width="1"/>`),
    );
    if (b.midi === options.hint) {
      const half = HINT_STROKE / 2;
      parts.push(
        `<rect class="hint" x="${n(half)}" y="${n(half)}" width="${n(w - HINT_STROKE)}" height="${n(h - HINT_STROKE)}" ` +
          `rx="${radius}" fill="none" stroke="${HINT_COLOUR}" stroke-width="${HINT_STROKE}"/>`,
      );
    }
    return `<g id="touch-${b.midi}" transform="translate(${n(b.x)} ${n(b.y)})">${parts.join("")}</g>`;
  });

  // The buttons share one size, so one clip in a button's own units serves them all.
  const [first] = buttons;
  const clip =
    face === "staff" && first
      ? `<defs><clipPath id="touch-button"><rect x="0" y="0" width="${n(first.width)}" height="${n(first.height)}" ` +
        `rx="${n(CORNER * first.width)}"/></clipPath></defs>`
      : "";
  const margin = PRESSED_STROKE / 2;
  const width = Math.max(0, ...buttons.map((b) => b.x + b.width)) + 2 * margin;
  const height = Math.max(0, ...buttons.map((b) => b.y + b.height)) + 2 * margin;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(-margin)} ${n(-margin)} ${n(width)} ${n(height)}">` +
    clip +
    drawn.join("") +
    "</svg>"
  );
}
