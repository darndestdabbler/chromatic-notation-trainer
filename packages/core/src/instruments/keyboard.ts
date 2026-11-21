// The keyboard template: a piano-style keyboard over a written range, the
// key to press filled in. Pitches are written MIDI numbers (60 is middle C);
// each key carries its pitch as `data-midi`.
import type { PitchRange } from "../curriculum/generator";

const WHITE_WIDTH = 20;
const WHITE_HEIGHT = 80;
const BLACK_WIDTH = 12;
const BLACK_HEIGHT = 50;
const STROKE = 1;

export const KEY_COLOURS = { white: "#ffffff", black: "#222222", pressed: "#1e88e5" } as const;

/** Pitch classes of the black keys. */
const BLACK = new Set([1, 3, 6, 8, 10]);

/** Whether a MIDI pitch is a black key. */
export function isBlackKey(midi: number): boolean {
  return BLACK.has(((midi % 12) + 12) % 12);
}

/** The keys from `range.lowest` to `range.highest` as an SVG string, `key` pressed. */
export function keyboardSvg(range: PitchRange, key: number): string {
  if (!Number.isInteger(key) || key < range.lowest || key > range.highest) {
    throw new RangeError(`key ${key} is outside the keyboard: ${range.lowest} to ${range.highest}`);
  }
  const whites: string[] = [];
  const blacks: string[] = [];
  let left = 0; // the left edge of the next white key
  let minX = 0;
  let maxX = 0;
  for (let midi = range.lowest; midi <= range.highest; midi++) {
    const fill = midi === key ? KEY_COLOURS.pressed : isBlackKey(midi) ? KEY_COLOURS.black : KEY_COLOURS.white;
    if (isBlackKey(midi)) {
      const x = left - BLACK_WIDTH / 2;
      blacks.push(rect(midi, x, BLACK_WIDTH, BLACK_HEIGHT, fill));
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x + BLACK_WIDTH);
    } else {
      whites.push(rect(midi, left, WHITE_WIDTH, WHITE_HEIGHT, fill));
      left += WHITE_WIDTH;
      maxX = Math.max(maxX, left);
    }
  }
  const x = minX - STROKE;
  const width = maxX - minX + 2 * STROKE;
  const height = WHITE_HEIGHT + 2 * STROKE;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${-STROKE} ${width} ${height}">` +
    whites.join("") +
    blacks.join("") +
    "</svg>"
  );
}

function rect(midi: number, x: number, width: number, height: number, fill: string): string {
  return `<rect data-midi="${midi}" x="${x}" y="0" width="${width}" height="${height}" fill="${fill}" stroke="#000000" stroke-width="${STROKE}"/>`;
}
