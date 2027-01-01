// The colourblind-safe palette: a pack's notehead colours redrawn in the
// Okabe-Ito colours, which stay distinct under the common colour-vision
// deficiencies.
import type { Notation, NoteheadRule } from "../pack/notation";

/** The Okabe-Ito colours other than black, which every palette keeps. */
export const OKABE_ITO = ["#e69f00", "#56b4e9", "#009e73", "#f0e442", "#0072b2", "#d55e00", "#cc79a7"];

const BLACK = "#000000";

function rgb(colour: string): [number, number, number] | undefined {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(colour)?.[1];
  if (!hex) return undefined;
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join("") : hex;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as [number, number, number];
}

/** One key for each colour however it is spelt: #f00 and #FF0000 are the same. */
function key(colour: string): string {
  return rgb(colour)?.join(",") ?? colour;
}

function distance(a: [number, number, number], b: [number, number, number]): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

/**
 * The notation with its notehead rules' colours replaced, distinct colour
 * by distinct colour in priority order, by the nearest Okabe-Ito colour not
 * yet taken (the nearest of all once each is taken), a colour spelt two
 * ways counting once. Black stays black, a colour that is not #rgb or
 * #rrggbb is kept, and nothing else changes.
 */
export function colourblindSafe(notation: Notation): Notation {
  const map = new Map<string, string>();
  const free = [...OKABE_ITO];
  for (const rule of notation.noteheadRules) {
    const colour = rule.apply.color;
    if (colour === undefined || map.has(key(colour))) continue;
    const value = rgb(colour);
    if (!value || value.every((c) => c === 0)) {
      map.set(key(colour), value ? BLACK : colour);
      continue;
    }
    const pool = free.length ? free : OKABE_ITO;
    const nearest = pool.reduce((a, b) => (distance(value, rgb(b)!) < distance(value, rgb(a)!) ? b : a));
    if (free.length) free.splice(free.indexOf(nearest), 1);
    map.set(key(colour), nearest);
  }
  const noteheadRules = notation.noteheadRules.map(
    (rule): NoteheadRule =>
      rule.apply.color === undefined
        ? rule
        : { ...rule, apply: { ...rule.apply, color: map.get(key(rule.apply.color))! } },
  );
  return { ...notation, noteheadRules };
}
