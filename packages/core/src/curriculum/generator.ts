// The seeded exercise generator. One parameter set serves both a
// learning-path round (a preset of it in curriculum.json) and, later, the
// learner's own choice of each parameter.
import { barTime, midiNumber, type Phrase, type Pitch, type Step } from "../music/phrase";
import { majorKey, scalePitches } from "./key";

/** The note value every note of a bar takes. */
export type Rhythm = "whole" | "half" | "quarter" | "eighth";

/** Each rhythm's note value: 1 whole, 2 half, 4 quarter, 8 eighth. */
const RHYTHM_BASES: Record<Rhythm, number> = { whole: 1, half: 2, quarter: 4, eighth: 8 };

/**
 * How the pitches follow one another. In the chromatic domain, `one-pitch`:
 * one pitch throughout; `chromatic`: one pitch a bar, a semitone up each bar.
 * In the key's scale, `two-fixed`: each note the tonic or its fifth;
 * `two-varying`: each note one of two scale pitches the seed draws; `scale`:
 * one pitch a bar, a scale step up each bar, tonic to tonic; `random`: each
 * note a scale pitch the seed draws.
 */
export type SequenceType = "one-pitch" | "chromatic" | "two-fixed" | "two-varying" | "scale" | "random";

/** The sequence types of each pitch domain. */
const DOMAINS: Record<ExerciseParams["pitchDomain"], SequenceType[]> = {
  chromatic: ["one-pitch", "chromatic"],
  scale: ["two-fixed", "two-varying", "scale", "random"],
};

export interface ExerciseParams {
  /** Notes in each bar: 1 to 8; the bar's time signature follows from them and the rhythm. */
  notesPerMeasure: number;
  /** The value of every note. */
  rhythm: Rhythm;
  /** Where pitches come from: every semitone spelled with sharps, or the key's scale spelled in the key. */
  pitchDomain: "chromatic" | "scale";
  sequenceType: SequenceType;
  /** How the notes of a bar divide it: only `uniform` for now. */
  rhythmType: "uniform";
  /** The major key, by its tonic ("G", "Bb"): C unless given. */
  key?: string;
}

/** The written pitches an exercise may use, as MIDI numbers, both ends included. */
export interface PitchRange {
  lowest: number;
  highest: number;
}

const ONE_PITCH_BARS = 4;
const CHROMATIC_BARS = 12;
/** Bars of the two-pitch and random sequences. */
const SCALE_BARS = 4;
/** A scale's eight pitches, tonic to tonic. */
const OCTAVE_BARS = 8;

/** Each pitch class spelled with sharps. */
const SHARP_SPELLING: [Step, number][] = [
  ["c", 0], ["c", 1], ["d", 0], ["d", 1], ["e", 0], ["f", 0],
  ["f", 1], ["g", 0], ["g", 1], ["a", 0], ["a", 1], ["b", 0],
];

/** The exercise for these parameters and this seed: the same seed, the same phrase. */
export function generateExercise(params: ExerciseParams, seed: number, range: PitchRange): Phrase {
  check(params);
  const key = params.key ?? "C";
  const random = mulberry32(seed);
  const n = params.notesPerMeasure;
  const base = RHYTHM_BASES[params.rhythm];
  return {
    time: barTime(n, base),
    key: majorKey(key),
    bars: barPitches(params.sequenceType, random, range, key, n, params.rhythm).map((bar) =>
      bar.map((pitch) => ({ pitch, base, dots: 0, tie: false })),
    ),
  };
}

/** Each bar's pitches, a pitch a note, for a sequence type. */
function barPitches(
  type: SequenceType,
  random: () => number,
  range: PitchRange,
  key: string,
  n: number,
  rhythm: Rhythm,
): Pitch[][] {
  const bars = (count: number, pitchAt: (bar: number, note: number) => Pitch) =>
    Array.from({ length: count }, (_, bar) => Array.from({ length: n }, (_, note) => pitchAt(bar, note)));
  if (type === "one-pitch") {
    const pitch = spell(pick(random, range.lowest, range.highest, "range"));
    return bars(ONE_PITCH_BARS, () => pitch);
  }
  if (type === "chromatic") {
    const start = pick(random, range.lowest, range.highest - (CHROMATIC_BARS - 1), "range");
    return bars(CHROMATIC_BARS, (bar) => spell(start + bar));
  }

  const scale = scalePitches(key, range);
  const tooNarrow = () => new RangeError(`range too narrow for ${type} in ${key} major: ${range.lowest} to ${range.highest}`);
  if (type === "random") {
    if (scale.length === 0) throw tooNarrow();
    return bars(SCALE_BARS, () => scale[pick(random, 0, scale.length - 1, "range")]);
  }
  const { tonic } = majorKey(key);
  const tonics = scale.flatMap((p, i) => (p.step === tonic.step && p.alter === tonic.alter ? [i] : []));
  if (type === "scale") {
    // A tonic whose octave above is in range: the scale's seven steps above it are too.
    const starts = tonics.filter((i) => i + 7 < scale.length);
    if (starts.length === 0) throw tooNarrow();
    const start = starts[pick(random, 0, starts.length - 1, "range")];
    return bars(OCTAVE_BARS, (bar) => scale[start + bar]);
  }

  let pair: [Pitch, Pitch];
  if (type === "two-fixed") {
    // The tonic nearest the range's centre, then its fifth: above it, else below.
    const centre = (range.lowest + range.highest) / 2;
    const distance = (i: number) => Math.abs(midiNumber(scale[i]) - centre);
    const t = tonics.reduce((a, b) => (distance(b) < distance(a) ? b : a), tonics[0]);
    const fifth = t === undefined ? undefined : (scale[t + 4] ?? scale[t - 3]);
    if (fifth === undefined) throw tooNarrow();
    pair = [scale[t], fifth];
  } else {
    if (scale.length < 2) throw tooNarrow();
    const first = pick(random, 0, scale.length - 1, "range");
    const other = pick(random, 0, scale.length - 2, "range");
    pair = [scale[first], scale[other < first ? other : other + 1]];
  }
  const notes = bars(SCALE_BARS, () => pair[pick(random, 0, 1, "range")]);
  const other = (p: Pitch) => (p === pair[0] ? pair[1] : pair[0]);
  const onePitch = (pitches: Pitch[]) => pitches.every((p) => p === pitches[0]);
  if (rhythm === "eighth" && n > 1) {
    // A bar of eighths carries both pitches: where a bar's draw gave one, its last note takes the other.
    for (const bar of notes) if (onePitch(bar)) bar[n - 1] = other(bar[0]);
  } else if (onePitch(notes.flat())) {
    // Both pitches are heard: if the draw gave only one, the last note takes the other.
    notes[SCALE_BARS - 1][n - 1] = other(notes[0][0]);
  }
  return notes;
}

const RHYTHM_WORDS: Record<Rhythm, [string, string]> = {
  whole: ["whole note", "whole notes"],
  half: ["half note", "half notes"],
  quarter: ["quarter note", "quarter notes"],
  eighth: ["eighth note", "beamed eighths"],
};

/** A sequence type in words; the scale's own and its random notes name their key. */
function sequenceInWords(params: ExerciseParams): string {
  const key = params.key ?? "C";
  switch (params.sequenceType) {
    case "one-pitch":
      return "one pitch";
    case "chromatic":
      return "chromatic sequence";
    case "two-fixed":
      return "tonic and fifth";
    case "two-varying":
      return "two pitches";
    case "scale":
      return `${key} major scale`;
    case "random":
      return `${key} major random`;
  }
}

/** A parameter set in words, as the banner and the folded rows show it: "chromatic sequence · 4 beamed eighths". */
export function paramsInWords(params: ExerciseParams): string {
  const sequence = sequenceInWords(params);
  const n = params.notesPerMeasure;
  return `${sequence} · ${n} ${RHYTHM_WORDS[params.rhythm][n === 1 ? 0 : 1]}`;
}

function check(params: ExerciseParams): void {
  const n = params.notesPerMeasure;
  if (!Number.isInteger(n) || n < 1 || n > 8) {
    throw new RangeError(`unsupported notesPerMeasure: ${params.notesPerMeasure}`);
  }
  if (!Object.hasOwn(RHYTHM_BASES, params.rhythm)) throw new RangeError(`unsupported rhythm: ${params.rhythm}`);
  if (!Object.hasOwn(DOMAINS, params.pitchDomain)) throw new RangeError(`unsupported pitchDomain: ${params.pitchDomain}`);
  if (!DOMAINS[params.pitchDomain].includes(params.sequenceType)) {
    throw new RangeError(`unsupported sequenceType for the ${params.pitchDomain} pitchDomain: ${params.sequenceType}`);
  }
  if (params.rhythmType !== "uniform") throw new RangeError(`unsupported rhythmType: ${params.rhythmType}`);
  if (params.key !== undefined) majorKey(params.key);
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
