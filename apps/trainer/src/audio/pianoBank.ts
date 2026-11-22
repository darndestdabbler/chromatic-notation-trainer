import type { AudioPort, SampleAsset } from './AudioPort';

/**
 * The piano bank, by sounding MIDI number: one sample every three semitones
 * from E♭2 (39) to C6 (84), built from MS Basic by tools/build-bank.mjs (see
 * assets/sounds/piano/LICENSE.md). Every pitch from 38 to 85 is within a
 * semitone of one.
 */
export const PIANO_SAMPLES: Readonly<Record<number, SampleAsset>> = {
  39: require('../../assets/sounds/piano/39.mp3'),
  42: require('../../assets/sounds/piano/42.mp3'),
  45: require('../../assets/sounds/piano/45.mp3'),
  48: require('../../assets/sounds/piano/48.mp3'),
  51: require('../../assets/sounds/piano/51.mp3'),
  54: require('../../assets/sounds/piano/54.mp3'),
  57: require('../../assets/sounds/piano/57.mp3'),
  60: require('../../assets/sounds/piano/60.mp3'),
  63: require('../../assets/sounds/piano/63.mp3'),
  66: require('../../assets/sounds/piano/66.mp3'),
  69: require('../../assets/sounds/piano/69.mp3'),
  72: require('../../assets/sounds/piano/72.mp3'),
  75: require('../../assets/sounds/piano/75.mp3'),
  78: require('../../assets/sounds/piano/78.mp3'),
  81: require('../../assets/sounds/piano/81.mp3'),
  84: require('../../assets/sounds/piano/84.mp3'),
};

const KEYS = Object.keys(PIANO_SAMPLES).map(Number);

/** The nearest sample to a sounding pitch, and the rate that shifts it there. */
export function pianoSample(midi: number): { sample: SampleAsset; rate: number } {
  const key = KEYS.reduce((best, k) => (Math.abs(k - midi) < Math.abs(best - midi) ? k : best));
  if (Math.abs(key - midi) > 1) {
    throw new RangeError(`No piano sample within a semitone of MIDI ${midi}`);
  }
  return { sample: PIANO_SAMPLES[key], rate: 2 ** ((midi - key) / 12) };
}

/** Plays a sounding pitch on the piano through the port. */
export function playPiano(port: AudioPort, midi: number): void {
  const { sample, rate } = pianoSample(midi);
  port.play(sample, rate);
}

/** The metronome's click, written by tools/make-click.mjs. */
export const CLICK_SAMPLE: SampleAsset = require('../../assets/sounds/click.wav');

/** The rate of an accented click: a fifth above the plain one. */
export const ACCENT_RATE = 1.5;

/** Plays a metronome click, higher on an accent. */
export function playClick(port: AudioPort, accent: boolean): void {
  port.play(CLICK_SAMPLE, accent ? ACCENT_RATE : 1);
}
