// The seeded exercise generator. One parameter set serves both a
// learning-path round (a preset of it in curriculum.json) and, later, the
// learner's own choice of each parameter.
import { barTime, type Note, type Phrase, type Pitch, type Step } from "../music/phrase";

/** The note value every note of a bar takes. */
export type Rhythm = "whole" | "half" | "quarter" | "eighth";

/** Each rhythm's note value: 1 whole, 2 half, 4 quarter, 8 eighth. */
const RHYTHM_BASES: Record<Rhythm, number> = { whole: 1, half: 2, quarter: 4, eighth: 8 };

export interface ExerciseParams {
  /** Notes in each bar: 1 to 8; the bar's time signature follows from them and the rhythm. */
  notesPerMeasure: number;
  /** The value of every note. */
  rhythm: Rhythm;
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
  const base = RHYTHM_BASES[params.rhythm];
  return {
    time: barTime(params.notesPerMeasure, base),
    key: { tonic: { step: "c", alter: 0 }, mode: "major" },
    bars: bars.map((midi) => uniformBar(midi, params.notesPerMeasure, base)),
  };
}

const RHYTHM_WORDS: Record<Rhythm, [string, string]> = {
  whole: ["whole note", "whole notes"],
  half: ["half note", "half notes"],
  quarter: ["quarter note", "quarter notes"],
  eighth: ["eighth note", "beamed eighths"],
};

/** A parameter set in words, as the banner and the folded rows show it: "chromatic sequence · 4 beamed eighths". */
export function paramsInWords(params: ExerciseParams): string {
  const sequence = params.sequenceType === "one-pitch" ? "one pitch" : "chromatic sequence";
  const n = params.notesPerMeasure;
  return `${sequence} · ${n} ${RHYTHM_WORDS[params.rhythm][n === 1 ? 0 : 1]}`;
}

function check(params: ExerciseParams): void {
  const n = params.notesPerMeasure;
  if (!Number.isInteger(n) || n < 1 || n > 8) {
    throw new RangeError(`unsupported notesPerMeasure: ${params.notesPerMeasure}`);
  }
  if (!Object.hasOwn(RHYTHM_BASES, params.rhythm)) throw new RangeError(`unsupported rhythm: ${params.rhythm}`);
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

function uniformBar(midi: number, notes: number, base: number): Note[] {
  return Array.from({ length: notes }, () => ({ pitch: spell(midi), base, dots: 0, tie: false }));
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
