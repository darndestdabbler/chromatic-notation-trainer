// The keyboard template: a piano-style keyboard of whole octaves over a
// written range, each C named under its key and the key to press filled in
// and outlined more heavily. Pitches are written MIDI numbers (60 is middle
// C, named C4); each key carries its pitch as `id="key-<midi>"` (not a `data-`
// attribute, which React on the web renames and warns about).
import type { PitchRange } from "../curriculum/generator";

// The keys 60% of the 80 and 50 they were until session 38, after the operator's mockup: the picture lower, the
// keys as wide, the Cs' names as large.
const WHITE_WIDTH = 20;
const WHITE_HEIGHT = 48;
const BLACK_WIDTH = 12;
const BLACK_HEIGHT = 30;
const STROKE = 1;
/** The pressed key's outline, heavier than the others' so the mark does not rest on colour alone. */
export const PRESSED_STROKE = 3;
/** Room around the keys for the pressed key's outline. */
const MARGIN = PRESSED_STROKE / 2;
/** The row under the keys that holds the Cs' names. */
const LABEL_HEIGHT = 14;
const LABEL_SIZE = 10;

export const KEY_COLOURS = { white: "#ffffff", black: "#222222", pressed: "#1e88e5" } as const;

/** Pitch classes of the black keys. */
const BLACK = new Set([1, 3, 6, 8, 10]);

const pitchClass = (midi: number) => ((midi % 12) + 12) % 12;

/** Whether a MIDI pitch is a black key. */
export function isBlackKey(midi: number): boolean {
  return BLACK.has(pitchClass(midi));
}

/**
 * The keys from the C at or below `range.lowest` to the C at or above
 * `range.highest` as an SVG string, `key` pressed (none with no key given)
 * and each C named under its key. A key outside `range` throws a RangeError.
 */
export function keyboardSvg(range: PitchRange, key?: number): string {
  if (key !== undefined && (!Number.isInteger(key) || key < range.lowest || key > range.highest)) {
    throw new RangeError(`key ${key} is outside the keyboard: ${range.lowest} to ${range.highest}`);
  }
  const first = range.lowest - pitchClass(range.lowest);
  const last = range.highest + ((12 - pitchClass(range.highest)) % 12);
  const whites: string[] = [];
  const blacks: string[] = [];
  const names: string[] = [];
  let left = 0; // the left edge of the next white key
  for (let midi = first; midi <= last; midi++) {
    const pressed = midi === key;
    if (isBlackKey(midi)) {
      blacks.push(rect(midi, left - BLACK_WIDTH / 2, BLACK_WIDTH, BLACK_HEIGHT, pressed ? KEY_COLOURS.pressed : KEY_COLOURS.black, pressed));
    } else {
      whites.push(rect(midi, left, WHITE_WIDTH, WHITE_HEIGHT, pressed ? KEY_COLOURS.pressed : KEY_COLOURS.white, pressed));
      if (pitchClass(midi) === 0) {
        names.push(
          `<text x="${left + WHITE_WIDTH / 2}" y="${WHITE_HEIGHT + LABEL_HEIGHT - 2}" font-family="sans-serif" ` +
            `font-size="${LABEL_SIZE}" text-anchor="middle" fill="#000000">C${Math.floor(midi / 12) - 1}</text>`,
        );
      }
      left += WHITE_WIDTH;
    }
  }
  // A range of whole octaves starts and ends on a white key, so the white keys span the width.
  const width = left + 2 * MARGIN;
  const height = WHITE_HEIGHT + LABEL_HEIGHT + 2 * MARGIN;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-MARGIN} ${-MARGIN} ${width} ${height}">` +
    whites.join("") +
    blacks.join("") +
    names.join("") +
    "</svg>"
  );
}

function rect(midi: number, x: number, width: number, height: number, fill: string, pressed: boolean): string {
  const stroke = pressed ? PRESSED_STROKE : STROKE;
  return `<rect id="key-${midi}" x="${x}" y="0" width="${width}" height="${height}" fill="${fill}" stroke="#000000" stroke-width="${stroke}"/>`;
}
