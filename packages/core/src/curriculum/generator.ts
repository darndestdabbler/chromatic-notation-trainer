// The seeded exercise generator. One parameter set serves both a
// learning-path round (a preset of it in curriculum.json) and, later, the
// learner's own choice of each parameter.
import { barTime, midiNumber, type Phrase, type Pitch } from "../music/phrase";
import { chromaticPitches, majorKey, scaleOctave, scalePitches } from "./key";

/** The note value every note of a bar takes. */
export type Rhythm = "whole" | "half" | "quarter" | "eighth";

/** Each rhythm's note value: 1 whole, 2 half, 4 quarter, 8 eighth. */
const RHYTHM_BASES: Record<Rhythm, number> = { whole: 1, half: 2, quarter: 4, eighth: 8 };

/**
 * How the pitches follow one another. In the chromatic domain, `one-pitch`:
 * one pitch throughout; `chromatic`: one pitch a bar, a semitone up each bar.
 * In the key's scale, `two-fixed`: each note the tonic or its fifth;
 * `two-varying`: each note one of two scale pitches the seed draws; `random`:
 * each note a scale pitch the seed draws. In both, over one octave of the
 * domain's scale (`scaleOctave`): `scale`: one pitch a bar, a step up each
 * bar, tonic to tonic; `distinct`: each bar's notes different pitches the
 * seed draws; `whole-scale`: the octave in bars of four quarters, a lone
 * last pitch a whole note.
 */
export type SequenceType =
  | "one-pitch"
  | "chromatic"
  | "two-fixed"
  | "two-varying"
  | "scale"
  | "random"
  | "distinct"
  | "whole-scale";

/** The sequence types of each pitch domain. */
const DOMAINS: Record<ExerciseParams["pitchDomain"], SequenceType[]> = {
  chromatic: ["one-pitch", "chromatic", "scale", "distinct", "whole-scale"],
  scale: ["two-fixed", "two-varying", "scale", "random", "distinct", "whole-scale"],
};

/** A bar of the `quarter-quarter-half` rhythm type: its notes' values. */
const QUARTER_QUARTER_HALF = [4, 4, 2];

/** The rhythm types whose bars are 4/4 patterns, the seed choosing one a bar. */
type PatternedRhythm = "eighths" | "rests" | "dotted" | "sixteenths" | "syncopated";

/** A note of a pattern: its value, a rest or not, and tied to the next or not. */
interface PatternNote {
  base: number;
  dots: number;
  rest: boolean;
  tie: boolean;
}

const note = (base: number, dots = 0, tie = false): PatternNote => ({ base, dots, rest: false, tie });
const S = note(16);
const E = note(8);
const Q = note(4);
const E_TIED = note(8, 0, true);
const E_DOT = note(8, 1);
const Q_DOT = note(4, 1);
const R_E: PatternNote = { ...E, rest: true };
const R_Q: PatternNote = { ...Q, rest: true };

/**
 * Each patterned rhythm type's one-bar 4/4 patterns, in LilyPond: each with
 * four notes or more, so a bar sounds four pitches. No tie crosses a bar line.
 */
const RHYTHM_PATTERNS: Record<PatternedRhythm, PatternNote[][]> = {
  eighths: [
    [E, E, E, E, E, E, E, E], // c8 c8 c8 c8 c8 c8 c8 c8
    [Q, E, E, Q, E, E], // c4 c8 c8 c4 c8 c8
    [E, E, Q, E, E, Q], // c8 c8 c4 c8 c8 c4
  ],
  rests: [
    [Q, Q, Q, E, R_E], // c4 c4 c4 c8 r8
    [R_E, E, Q, Q, Q], // r8 c8 c4 c4 c4
    [E, E, R_Q, Q, Q], // c8 c8 r4 c4 c4
  ],
  dotted: [
    [Q_DOT, E, Q, Q], // c4. c8 c4 c4
    [Q, Q, Q_DOT, E], // c4 c4 c4. c8
    [Q_DOT, E, Q_DOT, E], // c4. c8 c4. c8
    [Q, Q_DOT, E, Q], // c4 c4. c8 c4
  ],
  sixteenths: [
    [S, S, S, S, Q, Q, Q], // c16 c16 c16 c16 c4 c4 c4
    [E_DOT, S, Q, E_DOT, S, Q], // c8. c16 c4 c8. c16 c4
    [Q, E, S, S, Q, Q], // c4 c8 c16 c16 c4 c4
  ],
  syncopated: [
    [Q, E, E_TIED, E, E, Q], // c4 c8 c8~ c8 c8 c4
    [E, E_TIED, E, E, Q, Q], // c8 c8~ c8 c8 c4 c4
    [Q, Q, E, E_TIED, E, E], // c4 c4 c8 c8~ c8 c8
  ],
};

const isPatterned = (rhythmType: string): rhythmType is PatternedRhythm => Object.hasOwn(RHYTHM_PATTERNS, rhythmType);

export interface ExerciseParams {
  /** Notes in each bar: 1 to 8; the bar's time signature follows from them and the rhythm. */
  notesPerMeasure: number;
  /** The value of every note. */
  rhythm: Rhythm;
  /** Where pitches come from: every semitone spelled with sharps, or the key's scale spelled in the key. */
  pitchDomain: "chromatic" | "scale";
  sequenceType: SequenceType;
  /**
   * How the notes of a bar divide it: `uniform`, every note the rhythm's
   * value; `quarter-quarter-half`, a 4/4 bar of three notes (three notes
   * with the quarter rhythm). The rest are 4/4 bars of a pattern the seed
   * chooses (four notes with the quarter rhythm), the bar's pitches taken
   * in turn: `eighths`, eighths among quarters; `rests`, quarter rests;
   * `dotted`, dotted quarters and halves; `sixteenths`, sixteenths and dotted
   * eighths; `syncopated`, eighths tied across the beat, the tied note and
   * the next one pitch.
   */
  rhythmType: "uniform" | "quarter-quarter-half" | PatternedRhythm;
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
/** Bars of the two-pitch, random and distinct sequences. */
const SCALE_BARS = 4;

/** The exercise for these parameters and this seed: the same seed, the same phrase. */
export function generateExercise(params: ExerciseParams, seed: number, range: PitchRange): Phrase {
  check(params);
  const key = params.key ?? "C";
  const random = mulberry32(seed);
  const n = params.notesPerMeasure;
  const base = RHYTHM_BASES[params.rhythm];
  const threeNotes = params.rhythmType === "quarter-quarter-half";
  const pitches = barPitches(params, random, range, key);
  const rhythmType = params.rhythmType;
  if (isPatterned(rhythmType)) {
    // Chosen after the pitches, so the other rhythm types' exercises draw as they did.
    const patterns = RHYTHM_PATTERNS[rhythmType];
    return {
      time: barTime(4, 4),
      key: majorKey(key),
      bars: pitches.map((bar) => {
        let next = 0;
        let held: Pitch | null = null;
        return patterns[pick(random, 0, patterns.length - 1, "patterns")].map(({ base, dots, rest, tie }) => {
          // A rest takes no pitch; the note after a tie keeps the tied note's.
          const pitch = rest ? null : (held ?? bar[next++ % bar.length]);
          held = tie ? pitch : null;
          return { pitch, base, dots, tie };
        });
      }),
    };
  }
  return {
    time: threeNotes ? barTime(4, 4) : barTime(n, base),
    key: majorKey(key),
    bars: pitches.map((bar) =>
      bar.map((pitch, i) => ({
        pitch,
        // A bar of one note where the bar has more (the whole scale's lone upper tonic) holds the 4/4 bar.
        base: threeNotes ? QUARTER_QUARTER_HALF[i] : bar.length < n ? 1 : base,
        dots: 0,
        tie: false,
      })),
    ),
  };
}

/** Each bar's pitches, a pitch a note, for the parameters' sequence type. */
function barPitches(params: ExerciseParams, random: () => number, range: PitchRange, key: string): Pitch[][] {
  const { sequenceType: type, notesPerMeasure: n, rhythm } = params;
  const bars = (count: number, pitchAt: (bar: number, note: number) => Pitch) =>
    Array.from({ length: count }, (_, bar) => Array.from({ length: n }, (_, note) => pitchAt(bar, note)));
  if (type === "scale" || type === "distinct" || type === "whole-scale") {
    const octave = scaleOctave(params.pitchDomain, key, range);
    if (type === "scale") return bars(octave.length, (bar) => octave[bar]);
    if (type === "whole-scale") {
      return Array.from({ length: Math.ceil(octave.length / n) }, (_, bar) => octave.slice(bar * n, (bar + 1) * n));
    }
    // n different pitches a bar: the first n of a partial shuffle of the octave.
    return Array.from({ length: SCALE_BARS }, () => {
      const drawn = [...octave];
      for (let i = 0; i < n; i++) {
        const j = pick(random, i, drawn.length - 1, "range");
        [drawn[i], drawn[j]] = [drawn[j], drawn[i]];
      }
      return drawn.slice(0, n);
    });
  }
  if (type === "one-pitch" || type === "chromatic") {
    const semitones = chromaticPitches(range);
    if (type === "one-pitch") {
      const pitch = semitones[pick(random, 0, semitones.length - 1, "range")];
      return bars(ONE_PITCH_BARS, () => pitch);
    }
    const start = pick(random, 0, semitones.length - CHROMATIC_BARS, "range");
    return bars(CHROMATIC_BARS, (bar) => semitones[start + bar]);
  }

  const scale = scalePitches(key, range);
  const tooNarrow = () => new RangeError(`range too narrow for ${type} in ${key} major: ${range.lowest} to ${range.highest}`);
  if (type === "random") {
    if (scale.length === 0) throw tooNarrow();
    return bars(SCALE_BARS, () => scale[pick(random, 0, scale.length - 1, "range")]);
  }
  const { tonic } = majorKey(key);
  const tonics = scale.flatMap((p, i) => (p.step === tonic.step && p.alter === tonic.alter ? [i] : []));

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

const PATTERN_WORDS: Record<PatternedRhythm, string> = {
  eighths: "eighths",
  rests: "with rests",
  dotted: "dotted rhythms",
  sixteenths: "sixteenths",
  syncopated: "syncopation",
};

/** A sequence type in words; the scale's own and its random notes name their key, the octave's sequences their scale. */
function sequenceInWords(params: ExerciseParams): string {
  const key = params.key ?? "C";
  const scale = params.pitchDomain === "chromatic" ? "chromatic scale" : `${key} major scale`;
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
      return scale;
    case "random":
      return `${key} major random`;
    case "distinct":
      return `different pitches of the ${scale}`;
    case "whole-scale":
      return `the whole ${scale}`;
  }
}

/**
 * A parameter set in words, as the banner and the folded rows show it:
 * "chromatic sequence · 4 beamed eighths", "different pitches of the C major
 * scale · quarter, quarter, half".
 */
export function paramsInWords(params: ExerciseParams): string {
  const sequence = sequenceInWords(params);
  if (params.rhythmType === "quarter-quarter-half") return `${sequence} · quarter, quarter, half`;
  if (isPatterned(params.rhythmType)) return `${sequence} · ${PATTERN_WORDS[params.rhythmType]}`;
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
  const rhythmType = params.rhythmType;
  // The 4/4 rhythm types take the quarter rhythm: quarter-quarter-half three notes, a pattern four.
  const fourFour = rhythmType === "quarter-quarter-half" ? 3 : isPatterned(rhythmType) ? 4 : undefined;
  if (fourFour !== undefined) {
    if (n !== fourFour || params.rhythm !== "quarter") {
      throw new RangeError(`unsupported rhythmType ${rhythmType} for ${n} ${params.rhythm} notes: it takes ${fourFour} with the quarter rhythm`);
    }
  } else if (rhythmType !== "uniform") throw new RangeError(`unsupported rhythmType: ${rhythmType}`);
  if (params.sequenceType === "whole-scale" && (n !== 4 || params.rhythm !== "quarter" || params.rhythmType !== "uniform")) {
    throw new RangeError(`unsupported parameters for whole-scale: it takes 4 uniform quarter notes a bar`);
  }
  if (params.key !== undefined) majorKey(params.key);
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
