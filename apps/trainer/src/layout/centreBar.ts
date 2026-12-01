import type { PhraseLine } from '@cnt/core';

/**
 * A one-bar line with its notes centred: the heads, and the beams with them,
 * moved by one amount so the heads' centres sit midway between `lead` (from
 * the bar's start: the room a clef and a key signature take) and the bar line
 * at `line.width`. The staff and the bar line stay where they are.
 */
export function centreBar(line: PhraseLine, lead: number): PhraseLine {
  if (line.heads.length === 0) return line;
  const xs = line.heads.map((head) => head.x);
  const shift = (lead + line.width) / 2 - (Math.min(...xs) + Math.max(...xs)) / 2;
  return {
    ...line,
    heads: line.heads.map((head) => ({ ...head, x: head.x + shift })),
    beams: line.beams.map((beam) => ({ ...beam, x1: beam.x1 + shift, x2: beam.x2 + shift })),
  };
}
