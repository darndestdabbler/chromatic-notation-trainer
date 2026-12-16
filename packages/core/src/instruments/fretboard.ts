// The fretboard template: the strings, the first at the bottom, crossed by the
// nut and the frets, each string named at the nut, and the place to play a
// written pitch marked: a filled mark between the frets on the stopped
// string, or a hollow mark before the nut for an open one. A tuning is the
// open strings' written MIDI numbers in the strings' order, which need not
// rise (the ukulele's first string, G4, is above its second); a string is its
// index in it. Each mark carries its string and fret as `id="fret-<string>-<fret>"`, as
// the keyboard's keys carry their pitch (not as `data-` attributes, which
// React on the web renames and warns about).

// Since session 38 the strings 13 apart (from 16) and their names 12 high (from 10), after the operator's mockup:
// the picture lower, the names larger, the marks and margins fitted to them.
const FRET_WIDTH = 24;
const STRING_GAP = 13;
/** The column of the strings' names, wide enough for a sharp's, then the column of the open marks, before the nut. */
const NAME_WIDTH = 16;
const OPEN_WIDTH = 16;
const NUT = NAME_WIDTH + OPEN_WIDTH;
const MARGIN = 8;
/** A mark's radius: with its outline, no wider than its string's gap. */
const MARK_RADIUS = 5.5;
const NAME_SIZE = 12;

/** The mark's colour, the keyboard's pressed blue. */
export const MARK_COLOUR = "#1e88e5";

const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

/**
 * Where a written pitch is played: the string that gives it at the lowest
 * fret (0 is open) within `frets`. A pitch no string reaches throws a RangeError.
 */
export function fretPosition(tuning: number[], frets: number, written: number): { string: number; fret: number } {
  let best: { string: number; fret: number } | undefined;
  tuning.forEach((open, string) => {
    const fret = written - open;
    if (Number.isInteger(fret) && fret >= 0 && fret <= frets && (!best || fret < best.fret)) best = { string, fret };
  });
  if (!best) {
    throw new RangeError(`${written} is on no string of ${tuning.join(" ")} within ${frets} frets`);
  }
  return best;
}

/**
 * The fretboard of `tuning` with `frets` frets as an SVG string, the place to
 * play `written` marked (see fretPosition, whose RangeError it throws), or
 * nothing marked with no pitch given.
 */
export function fretboardSvg(tuning: number[], frets: number, written?: number): string {
  const position = written === undefined ? undefined : fretPosition(tuning, frets, written);
  const y = (s: number) => MARGIN + (tuning.length - 1 - s) * STRING_GAP; // the first string at the bottom, the last on top
  const right = NUT + frets * FRET_WIDTH;
  const top = y(tuning.length - 1);
  const bottom = y(0);
  const parts: string[] = [];
  for (let f = 0; f <= frets; f++) {
    const x = NUT + f * FRET_WIDTH;
    parts.push(line(x, top, x, bottom, f === 0 ? 4 : 1)); // the nut is heavier than the frets
  }
  tuning.forEach((open, s) => {
    parts.push(line(NUT, y(s), right, y(s), 1));
    parts.push(
      `<text x="${NAME_WIDTH / 2}" y="${y(s) + NAME_SIZE / 2 - 1}" font-family="sans-serif" font-size="${NAME_SIZE}" ` +
        `text-anchor="middle" fill="#000000">${NAMES[((open % 12) + 12) % 12]}</text>`,
    );
  });
  if (position) {
    const { string, fret } = position;
    const mark =
      fret === 0
        ? `fill="none" stroke="${MARK_COLOUR}" stroke-width="2"`
        : `fill="${MARK_COLOUR}" stroke="#000000" stroke-width="1"`;
    const markX = fret === 0 ? NAME_WIDTH + OPEN_WIDTH / 2 : NUT + (fret - 0.5) * FRET_WIDTH;
    parts.push(
      `<circle id="fret-${string}-${fret}" cx="${markX}" cy="${y(string)}" r="${MARK_RADIUS}" ${mark}/>`,
    );
  }
  const width = right + MARGIN;
  const height = bottom + MARGIN;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">${parts.join("")}</svg>`;
}

function line(x1: number, y1: number, x2: number, y2: number, width: number): string {
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#000000" stroke-width="${width}"/>`;
}
