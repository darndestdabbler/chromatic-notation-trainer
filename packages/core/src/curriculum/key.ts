// The key in a first, plain form: a major key named by its tonic ("G", "Bb",
// "F#"), its scale's pitches inside a range, each spelled in the key; the
// chromatic pitches of a range; and one octave of either domain's scale, as
// pitches and as the phrase a scale card shows; and the key lesson's phrases.
import { STEP_SEMITONES, type Key, type Phrase, type Pitch, type Step } from "../music/phrase";
import type { Instrument } from "../instruments/instrument";
import type { PitchRange } from "./generator";
import { songIn } from "./songs";

const STEPS: Step[] = ["c", "d", "e", "f", "g", "a", "b"];
/** Semitones above the tonic of each degree of the major scale. */
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const TONIC = /^([A-G])(#|b)?$/;

/** The major key a tonic names: "Bb" is B-flat major. A RangeError for a name that is not a tonic. */
export function majorKey(tonic: string): Key {
  const match = TONIC.exec(tonic);
  if (!match) throw new RangeError(`unknown key: "${tonic}"`);
  const alter = match[2] === "#" ? 1 : match[2] === "b" ? -1 : 0;
  return { tonic: { step: match[1].toLowerCase() as Step, alter }, mode: "major" };
}

/**
 * The written pitches of the major key named by its tonic inside a range,
 * low to high, each spelled in the key: F major's fourth is b-flat, not
 * a-sharp. A RangeError for a name that is not a tonic.
 */
export function scalePitches(key: string, range: PitchRange): Pitch[] {
  const { tonic } = majorKey(key);
  const first = STEPS.indexOf(tonic.step);
  const tonicClass = STEP_SEMITONES[tonic.step] + tonic.alter;
  const degrees = MAJOR.map((interval, i) => {
    const step = STEPS[(first + i) % 7];
    const pitchClass = mod(tonicClass + interval, 12);
    // The alteration that brings the step to the pitch class, between a double flat and a double sharp.
    const alter = mod(pitchClass - STEP_SEMITONES[step] + 6, 12) - 6;
    return { step, alter, pitchClass };
  });
  const pitches: Pitch[] = [];
  for (let midi = range.lowest; midi <= range.highest; midi++) {
    const degree = degrees.find((d) => d.pitchClass === mod(midi, 12));
    if (!degree) continue;
    const octave = Math.floor((midi - STEP_SEMITONES[degree.step] - degree.alter) / 12) - 4;
    pitches.push({ step: degree.step, alter: degree.alter, octave });
  }
  return pitches;
}

/** Each pitch class spelled with sharps. */
const SHARP_SPELLING: [Step, number][] = [
  ["c", 0], ["c", 1], ["d", 0], ["d", 1], ["e", 0], ["f", 0],
  ["f", 1], ["g", 0], ["g", 1], ["a", 0], ["a", 1], ["b", 0],
];

/** Every semitone inside a range, low to high, spelled with sharps: 48 is `c`, 61 is `cis'`. */
export function chromaticPitches(range: PitchRange): Pitch[] {
  const pitches: Pitch[] = [];
  for (let midi = range.lowest; midi <= range.highest; midi++) {
    const [step, alter] = SHARP_SPELLING[mod(midi, 12)];
    pitches.push({ step, alter, octave: Math.floor(midi / 12) - 4 });
  }
  return pitches;
}

/**
 * One octave of a pitch domain's scale inside a range, tonic to tonic: from
 * the lowest tonic whose octave above is also in the range, the key's major
 * scale spelled in the key (eight pitches), or in the chromatic domain every
 * semitone from C spelled with sharps (thirteen). A RangeError naming the
 * scale and the range when no tonic's octave fits.
 */
export function scaleOctave(pitchDomain: "chromatic" | "scale", key: string, range: PitchRange): Pitch[] {
  const chromatic = pitchDomain === "chromatic";
  const pitches = chromatic ? chromaticPitches(range) : scalePitches(key, range);
  const tonic = chromatic ? { step: "c", alter: 0 } : majorKey(key).tonic;
  const length = chromatic ? 13 : 8;
  const start = pitches.findIndex((p, i) => p.step === tonic.step && p.alter === tonic.alter && i + length <= pitches.length);
  if (start < 0) {
    const name = chromatic ? "chromatic scale" : `${key} major scale`;
    throw new RangeError(`range too narrow for the ${name}'s octave: ${range.lowest} to ${range.highest}`);
  }
  return pitches.slice(start, start + length);
}

/**
 * The phrase a scale card shows: `scaleOctave` as one bar of quarter notes
 * in its own time (8/4 for a major scale, 13/4 for the chromatic), in the
 * key (C major in the chromatic domain). A RangeError as `scaleOctave`'s.
 */
export function scalePhrase(pitchDomain: "chromatic" | "scale", key: string, range: PitchRange): Phrase {
  const octave = scaleOctave(pitchDomain, key, range);
  return {
    // A beat a quarter: barTime counts at most eight notes.
    time: { beats: octave.length, beatUnit: 4 },
    key: majorKey(pitchDomain === "chromatic" ? "C" : key),
    bars: [octave.map((pitch) => ({ pitch, base: 4, dots: 0, tie: false }))],
  };
}

/**
 * The key lesson's phrases: the key's major scale as the scale card's
 * (`scalePhrase` over the range), and the first four bars of Frère Jacques'
 * melody in the key and in the instrument's key after it (its first key when
 * the key is not one of its keys), each moved into the instrument's range as
 * `songIn` moves a song. A RangeError as `scalePhrase`'s and `songIn`'s.
 */
export function keyLesson(
  key: string,
  instrument: Instrument,
  range: PitchRange = instrument.range,
): { scale: Phrase; tunes: { key: string; melody: Phrase }[] } {
  const { keys } = instrument;
  const next = keys[(keys.indexOf(key) + 1) % keys.length];
  // The tune may be asked for in a key the instrument does not offer: the series' C on the mandolin.
  const offering = { ...instrument, keys: [...keys, key] };
  const tunes = [key, next].map((k) => {
    const { melody } = songIn("frere-jacques", k, "root", offering);
    return { key: k, melody: { ...melody, bars: melody.bars.slice(0, 4) } };
  });
  return { scale: scalePhrase("scale", key, range), tunes };
}

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}
