import { NUMBER_ROW } from '@cnt/core';

/**
 * The home screen's staff height, in screen pixels: the largest a measure is
 * drawn. 320 until session 34, which grew it into the room the top row of beat
 * markers left (session 33).
 */
export const STAFF_PIXELS = 400;

/**
 * The most of the column's inner width a measure is drawn across: since
 * session 38, after the operator's mockup, the staff shrunk whole to 70% of
 * it, which leaves room beside it for a clef and key and time signatures.
 */
export const STAFF_SHARE = 0.7;

/**
 * The rhythm graph's waveform under the measure, in staff spaces at the
 * measure's scale: 2½ since session 38 (11 pixels a space on a 360 by 640
 * phone), up from the 1.25 Demo 5's point 3 compressed it to.
 */
export const GRAPH_SPACES = 2.5;

/** The rhythm graph's beat numbers' size, in pixels, whatever the measure's scale. */
export const BEAT_NUMBER_PIXELS = 14;

/** The beat numbers' row under the waveform, in pixels: a little taller than the numbers, as the graph draws it. */
export const NUMBERS_ROW_PIXELS = NUMBER_ROW * BEAT_NUMBER_PIXELS;

/**
 * The size to draw a measure of `aspect` (height over width) at: as wide as
 * it can be within STAFF_SHARE of the window's width less `pad` either side,
 * the height the content `above` it leaves less `pad` above and below, and
 * STAFF_PIXELS of height.
 */
export function fitMeasure(
  window: { width: number; height: number },
  aspect: number,
  above: number,
  pad: number,
): { width: number; height: number } {
  const maxHeight = Math.min(window.height - above - 2 * pad, STAFF_PIXELS);
  const width = Math.max(0, Math.min(STAFF_SHARE * (window.width - 2 * pad), maxHeight / aspect));
  // Held to maxHeight, which width * aspect can pass by a rounding error.
  return { width, height: Math.max(0, Math.min(width * aspect, maxHeight)) };
}
