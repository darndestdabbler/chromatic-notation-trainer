import type { AudioPort, Cancel, SampleAsset } from './AudioPort';

/**
 * Each instrument's bank, by its id, then by sounding MIDI number: one sample
 * every three semitones, built from MS Basic by tools/build-bank.mjs (see each
 * bank's LICENSE.md). The piano's runs from E♭2 (39) to C7 (96), so every
 * pitch from 38 to 97 is within a semitone of one; the mandolin's from A♭3
 * (56) to B5 (83), covering 55 to 84; the ukulele's from C♯4 (61) to C♯6
 * (85), covering 60 to 86; the recorder's, which sounds an octave above its
 * written C4 to D6, from C♯5 (73) to C♯7 (97), covering 72 to 98, each made to
 * loop (see LOOPS); the guitar's, for Touch's plucked
 * notes, from C♯3 (49) to B♭6 (94), covering 48 to 95. Both the piano's and
 * the guitar's cover every pitch from C3 to B6, the NoteComb's F♯3 to B5 among
 * them.
 */
export const BANKS: Readonly<Record<string, Readonly<Record<number, SampleAsset>>>> = {
  piano: {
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
    87: require('../../assets/sounds/piano/87.mp3'),
    90: require('../../assets/sounds/piano/90.mp3'),
    93: require('../../assets/sounds/piano/93.mp3'),
    96: require('../../assets/sounds/piano/96.mp3'),
  },
  mandolin: {
    56: require('../../assets/sounds/mandolin/56.mp3'),
    59: require('../../assets/sounds/mandolin/59.mp3'),
    62: require('../../assets/sounds/mandolin/62.mp3'),
    65: require('../../assets/sounds/mandolin/65.mp3'),
    68: require('../../assets/sounds/mandolin/68.mp3'),
    71: require('../../assets/sounds/mandolin/71.mp3'),
    74: require('../../assets/sounds/mandolin/74.mp3'),
    77: require('../../assets/sounds/mandolin/77.mp3'),
    80: require('../../assets/sounds/mandolin/80.mp3'),
    83: require('../../assets/sounds/mandolin/83.mp3'),
  },
  ukulele: {
    61: require('../../assets/sounds/ukulele/61.mp3'),
    64: require('../../assets/sounds/ukulele/64.mp3'),
    67: require('../../assets/sounds/ukulele/67.mp3'),
    70: require('../../assets/sounds/ukulele/70.mp3'),
    73: require('../../assets/sounds/ukulele/73.mp3'),
    76: require('../../assets/sounds/ukulele/76.mp3'),
    79: require('../../assets/sounds/ukulele/79.mp3'),
    82: require('../../assets/sounds/ukulele/82.mp3'),
    85: require('../../assets/sounds/ukulele/85.mp3'),
  },
  recorder: {
    73: require('../../assets/sounds/recorder/73.mp3'),
    76: require('../../assets/sounds/recorder/76.mp3'),
    79: require('../../assets/sounds/recorder/79.mp3'),
    82: require('../../assets/sounds/recorder/82.mp3'),
    85: require('../../assets/sounds/recorder/85.mp3'),
    88: require('../../assets/sounds/recorder/88.mp3'),
    91: require('../../assets/sounds/recorder/91.mp3'),
    94: require('../../assets/sounds/recorder/94.mp3'),
    97: require('../../assets/sounds/recorder/97.mp3'),
  },
  guitar: {
    49: require('../../assets/sounds/guitar/49.mp3'),
    52: require('../../assets/sounds/guitar/52.mp3'),
    55: require('../../assets/sounds/guitar/55.mp3'),
    58: require('../../assets/sounds/guitar/58.mp3'),
    61: require('../../assets/sounds/guitar/61.mp3'),
    64: require('../../assets/sounds/guitar/64.mp3'),
    67: require('../../assets/sounds/guitar/67.mp3'),
    70: require('../../assets/sounds/guitar/70.mp3'),
    73: require('../../assets/sounds/guitar/73.mp3'),
    76: require('../../assets/sounds/guitar/76.mp3'),
    79: require('../../assets/sounds/guitar/79.mp3'),
    82: require('../../assets/sounds/guitar/82.mp3'),
    85: require('../../assets/sounds/guitar/85.mp3'),
    88: require('../../assets/sounds/guitar/88.mp3'),
    91: require('../../assets/sounds/guitar/91.mp3'),
    94: require('../../assets/sounds/guitar/94.mp3'),
  },
};

/** The nearest sample in an instrument's bank to a sounding pitch, and the rate that shifts it there. */
export function bankSample(instrument: string, midi: number): { sample: SampleAsset; rate: number } {
  const bank = BANKS[instrument];
  if (!bank) throw new RangeError(`No sound bank for ${instrument}`);
  const key = Object.keys(bank)
    .map(Number)
    .reduce((best, k) => (Math.abs(k - midi) < Math.abs(best - midi) ? k : best));
  if (Math.abs(key - midi) > 1) {
    throw new RangeError(`No ${instrument} sample within a semitone of MIDI ${midi}`);
  }
  return { sample: bank[key], rate: 2 ** ((midi - key) / 12) };
}

/**
 * The loops of the banks whose notes do not die away, in seconds of each sample: the recorder's, which
 * tools/build-bank.mjs makes to loop from 1 to 2 seconds (its LOOP), so a held note repeats that second until it ends.
 */
export const LOOPS: Readonly<Record<string, { loopStart: number; loopEnd: number }>> = {
  recorder: { loopStart: 1, loopEnd: 2 },
};

/**
 * Plays a sounding pitch from an instrument's bank through the port: in a pass, delay seconds into it; at once unless
 * given. Given the note's `length` in seconds, a sustained instrument's note (the recorder's) is held that long, its
 * sample looping, and ended there; a plucked or struck note rings as its sample does, whatever its length.
 */
export function playNote(port: AudioPort, instrument: string, midi: number, delay?: number, length?: number): Cancel {
  const { sample, rate } = bankSample(instrument, midi);
  const loop = LOOPS[instrument];
  return loop && length !== undefined ? port.play(sample, rate, delay, { length, ...loop }) : port.play(sample, rate, delay);
}

/** The metronome's click, written by tools/make-click.mjs. */
export const CLICK_SAMPLE: SampleAsset = require('../../assets/sounds/click.wav');

/** The rate of an accented click: a fifth above the plain one. */
export const ACCENT_RATE = 1.5;

/** Every sample an instrument's notes and the metronome play: what the screen decodes before the first tap, so none is decoded on a tap's path. */
export function bankSamples(instrument: string): SampleAsset[] {
  return [...Object.values(BANKS[instrument]), CLICK_SAMPLE];
}

/** Plays a metronome click, higher on an accent: in a pass, delay seconds into it; at once unless given. */
export function playClick(port: AudioPort, accent: boolean, delay?: number): Cancel {
  return port.play(CLICK_SAMPLE, accent ? ACCENT_RATE : 1, delay);
}
