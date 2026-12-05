import type { PhraseLine } from '@cnt/core';

/**
 * A line with each bar's notes centred between its own bar lines: a bar's
 * heads and rests, and the beams and dots with them, moved by one amount so
 * the outermost of their centres sit midway between the bar's left — `lead`
 * (from the line's start: the room a clef and a key signature take) for the
 * first bar, the bar line before it for a later one — and its own bar line.
 * No head or rest crosses a bar line, as one shift for the whole line made it
 * on a two-bar line whose notes are not balanced about its middle (Demo 7),
 * and as centring on the heads alone made it for a bar ending in rests. The
 * bar's onsets move with it. The staff and the bar lines stay where they are.
 */
export function centreBar(line: PhraseLine, lead: number): PhraseLine {
  if (line.onsets.length === 0) return line;
  const first = line.onsets[0].bar;
  const shifts = line.barLines.map((right, i) => {
    const xs = [...line.heads, ...line.rests].filter((drawn) => drawn.bar - first === i).map((drawn) => drawn.x);
    if (xs.length === 0) return 0;
    const left = i === 0 ? lead : line.barLines[i - 1];
    return (left + right) / 2 - (Math.min(...xs) + Math.max(...xs)) / 2;
  });
  const shiftOf = (bar: number) => shifts[bar - first];
  // A beam joins two stems of one bar: it is in the first bar whose bar line is past its start.
  const barOf = (x: number) => {
    const i = line.barLines.findIndex((right) => x <= right);
    return i < 0 ? line.barLines.length - 1 : i;
  };
  return {
    ...line,
    heads: line.heads.map((head) => ({ ...head, x: head.x + shiftOf(head.bar) })),
    rests: line.rests.map((rest) => {
      const shift = shiftOf(rest.bar);
      return { ...rest, x: rest.x + shift, ...(rest.dot && { dot: { ...rest.dot, x: rest.dot.x + shift } }) };
    }),
    // Each onset with its bar, so the rhythm graph's beats stay with the heads and rests.
    onsets: line.onsets.map((onset) => ({ ...onset, x: onset.x + shiftOf(onset.bar) })),
    beams: line.beams.map((beam) => {
      const shift = shifts[barOf(beam.x1)];
      return { ...beam, x1: beam.x1 + shift, x2: beam.x2 + shift };
    }),
  };
}
