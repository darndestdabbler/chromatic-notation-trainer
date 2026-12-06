import { touchLayout, type PitchRange } from '@cnt/core';

/**
 * The least width a touch button is drawn at, in pixels: the landscape strip's
 * from the mockup (C4 to E5 across a 640 by 360 phone), and narrower in
 * portrait so a 360-wide window still holds an octave, C4 to C5 (the
 * operator's choice of 2026-12-06: one width cannot give both).
 */
export const TOUCH_BUTTON_PIXELS = { landscape: 56, portrait: 43 } as const;

/** A range's width in button widths, as the core's touchLayout lays it out. */
function buttonWidths(range: PitchRange): number {
  // Fitted to a box one unit wide, each button is 1 / (the range's width in buttons) wide.
  return 1 / touchLayout(range, { width: 1, height: 1 })[0].width;
}

/**
 * The touch instrument's range for a part on a strip `width` pixels wide: from
 * the C at or below the part's lowest note, as many pitches as the strip holds
 * at the least button width. Undefined when that range does not reach the
 * part's highest note: a part that does not fit is never transposed.
 */
export function touchRange(part: PitchRange, width: number, landscape: boolean): PitchRange | undefined {
  const least = landscape ? TOUCH_BUTTON_PIXELS.landscape : TOUCH_BUTTON_PIXELS.portrait;
  const lowest = part.lowest - (((part.lowest % 12) + 12) % 12);
  const fits = (highest: number) => buttonWidths({ lowest, highest }) * least <= width;
  if (!fits(lowest)) return undefined;
  let highest = lowest;
  while (fits(highest + 1)) highest++;
  return highest >= part.highest ? { lowest, highest } : undefined;
}
