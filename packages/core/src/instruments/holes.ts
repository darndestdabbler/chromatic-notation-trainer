// The holes template: a recorder lying along the strip, mouthpiece at the left,
// as session 121's mock-up drew it and the operator approved it
// (docs/planning/mockups/recorder.svg): the beak and its window, the thumb
// hole behind (drawn dashed) left of hole 1, holes 1 to 3 for the left hand, a
// gap, holes 4 and 5, then holes 6 and 7, each a pair of small holes. A hole is
// open (white), covered (the fretboard's blue) or half covered: the pinched
// thumb's lower half blue, a double hole's lower small hole blue and its upper
// white. Each hole carries its name as `id="hole-<name>"` (thumb, 1 to 5, 6a,
// 6b, 7a, 7b, the a the lower of a pair), not as a `data-` attribute.
import { MARK_COLOUR } from "./fretboard";

/**
 * A fingering: eight letters, the thumb then holes 1 to 7, each "x" covered,
 * "o" open or "h" half covered. Only the thumb (pinched) and the double holes
 * 6 and 7 (the lower of the pair) are half covered.
 */
export type Fingering = string;

const FINGERING = /^[xoh][xo]{5}[xoh]{2}$/;

/** Whether a string is a fingering: eight letters of x, o and h, an h only on the thumb, hole 6 or hole 7. */
export function isFingering(value: unknown): value is Fingering {
  return typeof value === "string" && FINGERING.test(value);
}

const OPEN = "#ffffff";
const STROKE = `stroke="#000000" stroke-width="1.2"`;
/** The holes' centre line, a hole's radius and a double hole's small holes' radius and offset from it. */
const CY = 26;
const R = 8.5;
const SMALL_R = 4.6;
const SMALL_OFFSET = 5.4;
/** Each hole's centre along the body, the thumb's first. */
const X = [92, 124, 150, 176, 214, 240, 266, 294];

/**
 * The recorder as an SVG string, the holes covered as `fingering` says
 * (see isFingering, whose rule it throws a RangeError for breaking), or all
 * open with none given.
 */
export function holesSvg(fingering?: Fingering): string {
  if (fingering !== undefined && !isFingering(fingering)) {
    throw new RangeError(`not a fingering: "${fingering}"`);
  }
  const state = (i: number) => (fingering ?? "oooooooo")[i];
  const fill = (covered: boolean) => (covered ? MARK_COLOUR : OPEN);
  const parts = [
    // The body, the beak at the left; the joints; the window.
    `<path d="M8,20 L34,14 L70,13 L310,15 L322,12 L322,40 L310,37 L70,39 L34,38 L8,32 Z" fill="#f6efe2" ${STROKE}/>`,
    `<line x1="70" y1="13" x2="70" y2="39" stroke="#000000" stroke-width="0.8"/>`,
    `<line x1="306" y1="15" x2="306" y2="37" stroke="#000000" stroke-width="0.8"/>`,
    `<rect x="46" y="21" width="10" height="10" fill="#3a3a3a"/>`,
  ];
  // The thumb hole, behind: dashed, its lower half blue when pinched.
  const thumb = state(0);
  parts.push(
    `<circle id="hole-thumb" cx="${X[0]}" cy="${CY}" r="${R}" fill="${fill(thumb === "x")}" ${STROKE} stroke-dasharray="2.2 1.6"/>`,
  );
  if (thumb === "h") {
    parts.push(
      `<path id="hole-thumb-half" d="M${X[0] - R},${CY} A${R},${R} 0 0 0 ${X[0] + R},${CY} Z" fill="${MARK_COLOUR}" ${STROKE}/>`,
    );
  }
  for (let hole = 1; hole <= 5; hole++) {
    parts.push(`<circle id="hole-${hole}" cx="${X[hole]}" cy="${CY}" r="${R}" fill="${fill(state(hole) === "x")}" ${STROKE}/>`);
  }
  // The double holes: covered, both small holes; half, the lower (a) alone.
  for (const hole of [6, 7]) {
    const s = state(hole);
    parts.push(
      `<circle id="hole-${hole}b" cx="${X[hole]}" cy="${CY - SMALL_OFFSET}" r="${SMALL_R}" fill="${fill(s === "x")}" ${STROKE}/>`,
      `<circle id="hole-${hole}a" cx="${X[hole]}" cy="${CY + SMALL_OFFSET}" r="${SMALL_R}" fill="${fill(s !== "o")}" ${STROKE}/>`,
    );
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 328 52">${parts.join("")}</svg>`;
}
