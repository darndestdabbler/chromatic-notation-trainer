// Pitch, key, time signature, note and phrase: what a song or an exercise is,
// before any notation draws it.
import { duration, noteValue, type Duration } from "./duration";

export type Step = "c" | "d" | "e" | "f" | "g" | "a" | "b";

/** Semitones above C of each step. */
export const STEP_SEMITONES: Record<Step, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };

export interface Pitch {
  step: Step;
  /** +1 sharp, -1 flat, 0 natural. */
  alter: number;
  /** LilyPond's octave marks: 0 is `c` (the C below middle C), 1 is `c'`, -1 is `c,`. */
  octave: number;
}

export interface Key {
  tonic: { step: Step; alter: number };
  mode: "major" | "minor";
}

export interface TimeSignature {
  beats: number;
  beatUnit: number;
}

export interface Note {
  /** null for a rest. */
  pitch: Pitch | null;
  /** 1, 2, 4, 8 or 16. */
  base: number;
  dots: number;
  /** Tied to the note after it. */
  tie: boolean;
}

export interface Phrase {
  time: TimeSignature;
  key: Key;
  /** Every bar adds up to the time signature's bar length. */
  bars: Note[][];
}

/** `c` is MIDI 48, so `c'` is middle C, MIDI 60. */
export function midiNumber(pitch: Pitch): number {
  return 48 + 12 * pitch.octave + STEP_SEMITONES[pitch.step] + pitch.alter;
}

export function barLength(time: TimeSignature): Duration {
  return duration(time.beats, time.beatUnit);
}

/**
 * The time signature of one bar holding `count` notes (1 to 8) of value
 * `base` (1, 2, 4 or 8): counted in quarters when the bar is a whole number
 * of them (four eighths are 2/4), else in eighths (three eighths are 3/8).
 */
export function barTime(count: number, base: number): TimeSignature {
  if (!Number.isInteger(count) || count < 1 || count > 8) throw new RangeError(`unsupported count: ${count}`);
  if (![1, 2, 4, 8].includes(base)) throw new RangeError(`unsupported base: ${base}`);
  const quarters = (4 * count) / base;
  return Number.isInteger(quarters) ? { beats: quarters, beatUnit: 4 } : { beats: count, beatUnit: 8 };
}

export function noteDuration(note: Note): Duration {
  return noteValue(note.base, note.dots);
}
