import { NUMBER_ROW } from '@cnt/core';

/**
 * The home screen's staff height, in screen pixels: the largest a measure is
 * drawn, and since session 74 the largest each of the tallest place's two
 * staves is drawn. 320 until session 34, which grew it into the room the top
 * row of beat markers left (session 33).
 */
export const STAFF_PIXELS = 400;

/**
 * The most of the column's inner width a measure is drawn across: since
 * session 38, after the operator's mockup, the staff shrunk whole to 70% of
 * it, which leaves room beside it for a clef and key and time signatures.
 */
export const STAFF_SHARE = 0.7;

/**
 * The most of the column's inner width a two-bar group is drawn across: a
 * series' since session 49 (Demo 7's two-bar groups drawn too small), and a
 * song's, both its staves, since session 67 (Demo 9's songs drawn too
 * small). More than a one-bar group's, as its two bars need the room for a
 * clef and signatures only once, before its first bar. It is the least such a
 * group takes: two bars whose notes need more room than it gives them at a
 * one-bar group's scale (a song's eighths) take that room, up to the whole
 * column (the operator's choice, Demo 9).
 */
export const TWO_BAR_SHARE = 0.85;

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
 * A bar of four quarters, the room either side of it but not the clef and key
 * signature before it, in semitones (a drawing's unit): series 4's bar laid
 * out on one line in Oval-4-369 (62.004), the widest of the four bundled
 * notations' (Kite 4-369's is 62, 3-5-7-9's 46 and 4-8's 50). The staff's
 * scale is set so it spans STAFF_SHARE of the column's inner width, the size
 * Oval-4-369's was drawn at before session 74, and no bundled notation's is
 * set closer to fit.
 */
export const BAR_SEMITONES = 62.01;

/**
 * The tallest place's drawing, in semitones: a song's two staves, Yankee
 * Doodle's roots under its melody in C on the piano in Oval-4-369 (86), and
 * the rhythm graph's waveform under them (2½ staff spaces, 10 semitones at
 * most); its beat numbers' row is in pixels.
 */
export const TALLEST_SEMITONES = 96;

/**
 * Since session 74, the pixels to a semitone every staff is drawn at in a
 * column `window.width` wide (the screen's column, not the whole window) on a
 * window `window.height` high: whatever its notation and wherever in the
 * program, so a staff of one configuration is one height and a semitone (and an
 * octave) one height in every configuration. The largest at which series 4's
 * bar (BAR_SEMITONES) spans no more than STAFF_SHARE of the column's width less
 * `pad` either side, the tallest place's drawing fits the window's height less
 * `pad` above and below, and each of its two staves is no taller than
 * STAFF_PIXELS. A place's bars meet their width by their spacing, not by this.
 */
export function semitonePixels(window: { width: number; height: number }, pad: number): number {
  const byWidth = (STAFF_SHARE * (window.width - 2 * pad)) / BAR_SEMITONES;
  const byHeight = (window.height - 2 * pad - NUMBERS_ROW_PIXELS) / TALLEST_SEMITONES;
  return Math.max(0, Math.min(byWidth, byHeight, (2 * STAFF_PIXELS) / TALLEST_SEMITONES));
}

/**
 * The tallest one-staff place's staff, in semitones: every series' group,
 * its clef and key signature too, on the piano and the mandolin, in the four
 * bundled notations, laid out on one line. 4-8's series 18 on the piano (36)
 * is the tallest; Oval-4-369's is 33.05, Kite 4-369's 30.5, 3-5-7-9's 27. A
 * song's two staves, which the scrolling song replaces, are taller and
 * scroll.
 */
export const ONE_STAFF_SEMITONES = 36;

/**
 * Since session 75, the pixels to a semitone every staff is drawn at in the
 * landscape screen's staff region (layout/landscape.ts), the rhythm graph
 * having its own region under it: the largest at which series 4's bar
 * (BAR_SEMITONES) spans no more than STAFF_SHARE of the region's width less
 * `pad` either side, the tallest one-staff place's staff (ONE_STAFF_SEMITONES)
 * fits the region's height, and no larger than semitonePixels' cap. One scale
 * for every notation, as semitonePixels is.
 */
export function landscapeSemitonePixels(staff: { width: number; height: number }, pad: number): number {
  const byWidth = (STAFF_SHARE * (staff.width - 2 * pad)) / BAR_SEMITONES;
  const byHeight = staff.height / ONE_STAFF_SEMITONES;
  return Math.max(0, Math.min(byWidth, byHeight, (2 * STAFF_PIXELS) / TALLEST_SEMITONES));
}

/**
 * With Touch in portrait, the screen's parts other than the staff and the
 * NoteComb, in pixels: the description's and the chips' lines (48 each), the
 * instruction (22), the smaller transport (84: its padding, the large round,
 * the gap and the speed's line) and the measure's padding (16 above and below).
 */
export const TOUCH_CHROME_PIXELS = 48 + 48 + 22 + 84 + 2 * 16;

/**
 * A stop-gap (session 108) until a presentation mode frees the screen while
 * playing: with Touch in portrait, semitonePixels, but no larger than lets a
 * staff `staffSemitones` tall fit over a NoteComb `combHeight` pixels high
 * with the rest of the screen (TOUCH_CHROME_PIXELS). The staff's lines
 * beyond it (Configurator 1.3.0) can make a place's staff taller than the
 * window leaves room for; there it is drawn smaller.
 */
export function touchSemitonePixels(
  window: { width: number; height: number },
  pad: number,
  combHeight: number,
  staffSemitones: number,
): number {
  const room = (window.height - TOUCH_CHROME_PIXELS - combHeight) / staffSemitones;
  return Math.max(0, Math.min(semitonePixels(window, pad), room));
}

/** The pixels to a staff space of a notation of `semitonesPerStaffSpace`: semitonePixels' semitone times its space. */
export function staffSpacePixels(
  window: { width: number; height: number },
  semitonesPerStaffSpace: number,
  pad: number,
): number {
  return semitonePixels(window, pad) * semitonesPerStaffSpace;
}
