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
 * A bar of four quarters, the room either side of it but not the clef and key
 * signature before it, in semitones (a drawing's unit): series 4's bar laid
 * out on one line in Kite 4-369 (62), the pack the app started on until session 148. The staff's
 * scale is set so it spans STAFF_SHARE of the column's inner width. Since
 * session 133 some of the nine bundled notations' heads are wider (their bar
 * is 46 in Para-3-3579 to 71.01 in Oval-3-48): their notes are set closer to
 * fit, and the staff keeps its scale.
 */
export const BAR_SEMITONES = 62.01;

/**
 * The tallest place's drawing, in semitones: a song's two staves, Yankee
 * Doodle's roots under its melody in C on the piano in the Oval-4-369 of
 * before session 133 (86), whose scale is kept. 96
 * until session 115, when the rhythm graph under them (10 semitones at most,
 * and its beat numbers' row) was removed.
 */
export const TALLEST_SEMITONES = 86;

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
  const byHeight = (window.height - 2 * pad) / TALLEST_SEMITONES;
  return Math.max(0, Math.min(byWidth, byHeight, (2 * STAFF_PIXELS) / TALLEST_SEMITONES));
}

/**
 * The tallest one-staff place's staff, in semitones: every series' group,
 * its clef and key signature too, on the piano and the mandolin, in the nine
 * bundled notations, laid out on one line. Oval-4-369's (42.71) is the
 * tallest, then Heart-4-369's (42.36) and Kite 4-369's (40.99); Oval-2-3579's
 * is the least (31.86). 36 until session 133, before every pack had a clef. A
 * song's two staves, which the scrolling song replaces, are taller and
 * scroll.
 */
export const ONE_STAFF_SEMITONES = 43;

/**
 * Since session 75, the pixels to a semitone every staff is drawn at in the
 * landscape screen's staff region (layout/landscape.ts): the largest at which series 4's bar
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
 * Since session 110, the pixels to a semitone a staff is drawn at on the
 * portrait screen stopped: semitonePixels, but no larger than lets a drawing
 * `semitones` tall (the place's staff and its lines beyond the staff) fit in
 * `room` pixels, what the screen's other parts leave. The
 * lines beyond the staff (Configurator 1.3.0) can make a place's staff taller
 * than that; there it is drawn smaller until it plays, when the screen is the
 * staff and the strip alone and every staff is at semitonePixels.
 */
export function fittedSemitonePixels(
  window: { width: number; height: number },
  pad: number,
  room: number,
  semitones: number,
): number {
  return Math.max(0, Math.min(semitonePixels(window, pad), room / semitones));
}

/**
 * Since session 116 (Demo 14's item 15), the score's room on the portrait screen `height` pixels high: from the line
 * above it, `above` pixels from the screen's top (the top line and the chips line stopped, presentation mode's top
 * line playing), down to what is under it, `below` pixels at the screen's foot. Since session 125 it is the Play
 * Area's room (playArea), the instrument in it: `below` is the transport stopped and nothing presenting. None where
 * the rest leaves no room.
 */
export function scoreRoom(height: number, above: number, below: number): { top: number; height: number; centre: number } {
  const room = Math.max(0, height - above - below);
  return { top: above, height: room, centre: above + room / 2 };
}

/**
 * The Play Area's most margin between the score and the instrument (session 125, the operator's choice of 100 over
 * 200 on docs/planning/feedback/session-125-mockups.form.json).
 */
export const PLAY_AREA_MOST = 100;

/** The Play Area's least margin: where even this does not fit, the screen scrolls (session 125's form). */
export const PLAY_AREA_LEAST = 20;

/**
 * Since session 125 (Demo 15's test 19), the Play Area in a room `room` pixels high: the score, `score` pixels high,
 * a margin, and the instrument, `instrument` pixels high (with the instruction's line where it shows), measured as one
 * block. The margin is PLAY_AREA_MOST where the block fits the room, shrunk where it does not, never under
 * PLAY_AREA_LEAST; `top` is the block's offset in the room, which centres it, none where it is taller than the room.
 */
export function playArea(room: number, score: number, instrument: number): { margin: number; block: number; top: number } {
  const margin = Math.max(PLAY_AREA_LEAST, Math.min(PLAY_AREA_MOST, room - score - instrument));
  const block = score + margin + instrument;
  return { margin, block, top: Math.max(0, (room - block) / 2) };
}

/** The pixels to a staff space of a notation of `semitonesPerStaffSpace`: semitonePixels' semitone times its space. */
export function staffSpacePixels(
  window: { width: number; height: number },
  semitonesPerStaffSpace: number,
  pad: number,
): number {
  return semitonePixels(window, pad) * semitonesPerStaffSpace;
}
