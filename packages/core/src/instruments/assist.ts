// Assistance on the PitchOct (session 91): what the buttons' and the octave's
// settings read in Your turn. The next note of the part at the playhead, the
// note whose start is nearest, so a tap a little early or late belongs to the
// note it was meant for and the octave is ready before the tap; and the pitch
// classes of a key's scale, for the buttons outside it to be dimmed.
import { STEP_SEMITONES, type Key, type Note, type Phrase } from "../music/phrase";

/** A note's length in beats of `beatUnit`: a crotchet is one beat of 4. */
const beatsOf = (note: Note, beatUnit: number) => (beatUnit / note.base) * (2 - 1 / 2 ** note.dots);

/**
 * The next note of a part at a playhead in beats from its first bar (null or
 * undefined before the pass: its start), as its bar and its place in the bar:
 * the sounding note whose start is nearest, so a tap a little before or after
 * a start belongs to that note. Before the first note it is the first, past the
 * last the last; a rest is never chosen, nor a tied note's continuation, and
 * midway between two starts it is the later. Undefined for a part with no note.
 */
export function nextNote(phrase: Phrase, beat: number | null | undefined): { bar: number; note: number } | undefined {
  const at = beat ?? 0;
  let elapsed = 0;
  let tied = false;
  let nearest: { bar: number; note: number; distance: number } | undefined;
  phrase.bars.forEach((notes, bar) =>
    notes.forEach((n, note) => {
      const start = elapsed;
      elapsed += beatsOf(n, phrase.time.beatUnit);
      const starts = n.pitch !== null && !tied;
      tied = n.pitch !== null && n.tie;
      if (!starts) return;
      const distance = Math.abs(start - at);
      if (!nearest || distance <= nearest.distance) nearest = { bar, note, distance };
    }),
  );
  return nearest && { bar: nearest.bar, note: nearest.note };
}

/**
 * A pitch class played after a note, as a MIDI note: placed within a tritone of
 * the last note played, as LilyPond's relative pitches are, and upward on a
 * tritone; with no note played before it, in the octave given by its C.
 */
export function relativePitch(pitchClass: number, last: number | undefined, octave: number): number {
  if (last === undefined) return octave + pitchClass;
  const up = (((pitchClass - last) % 12) + 12) % 12;
  return last + (up <= 6 ? up : up - 12);
}

/** Semitones above the tonic of each degree of the major and the natural minor scale. */
const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] };

/** The seven pitch classes of a key's scale, major or natural minor, from its tonic up. */
export function scalePitchClasses(key: Key): number[] {
  const tonic = STEP_SEMITONES[key.tonic.step] + key.tonic.alter;
  return SCALES[key.mode].map((interval) => (((tonic + interval) % 12) + 12) % 12);
}
