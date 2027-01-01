// One note at sounding pitch. Pitches are MIDI numbers; a transposition is
// the semitones from written to sounding pitch: 0 for a concert instrument,
// -2 for a B-flat instrument, -9 for an E-flat alto.

/** A note to sound, timed in seconds from the start of playback. */
export type NoteEvent = {
  start: number;
  duration: number;
  midi: number;
  frequency: number;
};

/** The sounding MIDI pitch of a written pitch on an instrument. */
export function soundingPitch(written: number, transposition: number): number {
  return written + transposition;
}

/** A MIDI pitch's frequency in hertz, equal tempered with A4 (69) at 440. */
export function frequency(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/** The event list for one written note of `beats` beats at `bpm`. */
export function noteEvents(written: number, transposition: number, beats: number, bpm: number): NoteEvent[] {
  const midi = soundingPitch(written, transposition);
  return [{ start: 0, duration: (beats * 60) / bpm, midi, frequency: frequency(midi) }];
}
