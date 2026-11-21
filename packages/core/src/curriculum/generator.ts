// The seeded exercise generator. One parameter set serves both a
// learning-path round (a preset of it in curriculum.json) and, later, the
// learner's own choice of each parameter.
import type { Note, Phrase, Pitch, Step } from "../music/phrase";

export interface ExerciseParams {
  /** Notes in each 4/4 bar: 1, 2, 4 or 8. */
  notesPerMeasure: number;
  /** Where pitches come from: only `chromatic` for now. */
  pitchDomain: "chromatic";
  /** `one-pitch`: one pitch throughout; `chromatic`: one pitch a bar, a semitone up each bar. */
  sequenceType: "one-pitch" | "chromatic";
  /** How the notes of a bar divide it: only `uniform` for now. */
  rhythmType: "uniform";
}

/** The written pitches an exercise may use, as MIDI numbers, both ends included. */
export interface PitchRange {
  lowest: number;
  highest: number;
}

const NOTES_PER_MEASURE = [1, 2, 4, 8];
const ONE_PITCH_BARS = 4;
const CHROMATIC_BARS = 12;

/** Each pitch class spelled with sharps. */
const SHARP_SPELLING: [Step, number][] = [
  ["c", 0], ["c", 1], ["d", 0], ["d", 1], ["e", 0], ["f", 0],
  ["f", 1], ["g", 0], ["g", 1], ["a", 0], ["a", 1], ["b", 0],
];

/** The exercise for these parameters and this seed: the same seed, the same phrase. */
export function generateExercise(params: ExerciseParams, seed: number, range: PitchRange): Phrase {
  check(params);
  const random = mulberry32(seed);
  const bars =
    params.sequenceType === "one-pitch"
      ? new Array<number>(ONE_PITCH_BARS).fill(pick(random, range.lowest, range.highest, "range"))
      : chromaticBars(random, range);
  return {
    time: { beats: 4, beatUnit: 4 },
    key: { tonic: { step: "c", alter: 0 }, mode: "major" },
    bars: bars.map((midi) => uniformBar(midi, params.notesPerMeasure)),
  };
}

function check(params: ExerciseParams): void {
  if (!NOTES_PER_MEASURE.includes(params.notesPerMeasure)) {
    throw new RangeError(`unsupported notesPerMeasure: ${params.notesPerMeasure}`);
  }
  if (params.pitchDomain !== "chromatic") throw new RangeError(`unsupported pitchDomain: ${params.pitchDomain}`);
  if (params.sequenceType !== "one-pitch" && params.sequenceType !== "chromatic") {
    throw new RangeError(`unsupported sequenceType: ${params.sequenceType}`);
  }
  if (params.rhythmType !== "uniform") throw new RangeError(`unsupported rhythmType: ${params.rhythmType}`);
}

function chromaticBars(random: () => number, range: PitchRange): number[] {
  const start = pick(random, range.lowest, range.highest - (CHROMATIC_BARS - 1), "range");
  return Array.from({ length: CHROMATIC_BARS }, (_, i) => start + i);
}

function uniformBar(midi: number, notes: number): Note[] {
  return Array.from({ length: notes }, () => ({ pitch: spell(midi), base: notes, dots: 0, tie: false }));
}

/** A MIDI number as a pitch spelled with sharps: 48 is `c`, 60 is `c'`. */
function spell(midi: number): Pitch {
  const [step, alter] = SHARP_SPELLING[((midi % 12) + 12) % 12];
  return { step, alter, octave: Math.floor(midi / 12) - 4 };
}

/** A whole number from low to high inclusive. */
function pick(random: () => number, low: number, high: number, name: string): number {
  if (!Number.isInteger(low) || !Number.isInteger(high) || high < low) {
    throw new RangeError(`${name} too narrow for this exercise: ${low} to ${high}`);
  }
  return low + Math.floor(random() * (high - low + 1));
}

/** Mulberry32: a small, fast PRNG giving numbers in [0, 1) from a 32-bit seed. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
