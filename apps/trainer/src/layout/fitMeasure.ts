/**
 * The home screen's staff height, in screen pixels: the largest a measure is
 * drawn. 320 until session 34, which grew it into the room the top row of beat
 * markers left (session 33).
 */
export const STAFF_PIXELS = 400;

/**
 * The rhythm graph's height under the measure, in staff spaces: compressed
 * (Demo 5's point 3) from the 2 that session 33 gave it, the room the two rows
 * of beat markers took; the measure is fitted with the graph under it, so the
 * room this frees goes to the staff.
 */
export const GRAPH_SPACES = 1.25;

/**
 * The size to draw a measure of `aspect` (height over width) at: as wide as
 * it can be within the window less `pad` either side, the height the content
 * `above` it leaves less `pad` above and below, and STAFF_PIXELS of height.
 */
export function fitMeasure(
  window: { width: number; height: number },
  aspect: number,
  above: number,
  pad: number,
): { width: number; height: number } {
  const maxHeight = Math.min(window.height - above - 2 * pad, STAFF_PIXELS);
  const width = Math.max(0, Math.min(window.width - 2 * pad, maxHeight / aspect));
  // Held to maxHeight, which width * aspect can pass by a rounding error.
  return { width, height: Math.max(0, Math.min(width * aspect, maxHeight)) };
}
