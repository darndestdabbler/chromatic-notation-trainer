// The key in a first, plain form: a major key named by its tonic ("G", "Bb",
// "F#"), its scale's pitches inside a range, each spelled in the key, and
// its scale as a one-octave phrase for an instrument.
import type { Instrument } from "../instruments/instrument";
import { barTime, midiNumber, STEP_SEMITONES, type Key, type Phrase, type Pitch, type Step } from "../music/phrase";
import type { PitchRange } from "./generator";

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

/**
 * The key's scale for an instrument as a one-octave phrase from its tonic:
 * eight quarter notes in one bar, from the lowest tonic in the instrument's
 * starting range whose octave above lies in its range, spelled in the key.
 * A RangeError when no tonic fits.
 */
export function keyScale(key: string, instrument: Instrument): Phrase {
  const { tonic } = majorKey(key);
  const scale = scalePitches(key, instrument.range);
  const start = scale.findIndex(
    (p, i) =>
      p.step === tonic.step &&
      p.alter === tonic.alter &&
      midiNumber(p) >= instrument.start.lowest &&
      midiNumber(p) <= instrument.start.highest &&
      i + 7 < scale.length,
  );
  if (start < 0) throw new RangeError(`no tonic of ${key} major in ${instrument.name}'s starting range has its octave in range`);
  return {
    time: barTime(8, 4),
    key: majorKey(key),
    bars: [scale.slice(start, start + 8).map((pitch) => ({ pitch, base: 4, dots: 0, tie: false }))],
  };
}

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}
