import { mandolin, parsePhrase, phraseEvents, piano, recorder, ukulele } from '@cnt/core';

import type { AudioPort, SampleAsset } from '../src/audio/AudioPort';
import type { Sustain } from '../src/audio/AudioPort';
import { ACCENT_RATE, BANKS, bankSample, bankSamples, CLICK_SAMPLE, LOOPS, playClick, playNote } from '../src/audio/soundBank';

const SEMITONE = 2 ** (1 / 12);

/** A port that records each play as its sample, rate and delay, and each held note's sample and rate. */
function fakePort() {
  const calls: [SampleAsset, number, number | undefined][] = [];
  const held: [SampleAsset, number][] = [];
  const cancel = () => {};
  const port: AudioPort = {
    play: (sample, rate, delay) => {
      calls.push([sample, rate, delay]);
      return cancel;
    },
    hold: (sample, rate) => {
      held.push([sample, rate]);
      return cancel;
    },
    preload: () => {},
    prime: () => {},
    now: () => 0,
    latency: () => 0,
  };
  return { port, calls, held, cancel };
}

const keys = (instrument: string) => Object.keys(BANKS[instrument]).map(Number);

test('playClick plays the click at once at rate 1, and higher on an accent', () => {
  const { port, calls } = fakePort();
  playClick(port, false);
  playClick(port, true);
  expect(calls).toEqual([
    [CLICK_SAMPLE, 1, undefined],
    [CLICK_SAMPLE, ACCENT_RATE, undefined],
  ]);
  expect(ACCENT_RATE).toBeGreaterThan(1);
});

test('playNote and playClick pass the delay to the port and return its cancel', () => {
  const { port, calls, cancel } = fakePort();
  expect(playNote(port, 'piano', 60, 1.5)).toBe(cancel);
  expect(playClick(port, true, 2.25)).toBe(cancel);
  expect(calls).toEqual([
    [BANKS.piano[60], 1, 1.5],
    [CLICK_SAMPLE, ACCENT_RATE, 2.25],
  ]);
});

test('the piano bank has twenty samples, one every three semitones from 39 to 96', () => {
  expect(keys('piano')).toEqual([39, 42, 45, 48, 51, 54, 57, 60, 63, 66, 69, 72, 75, 78, 81, 84, 87, 90, 93, 96]);
});

test('the mandolin bank has ten samples, one every three semitones from 56 to 83', () => {
  expect(keys('mandolin')).toEqual([56, 59, 62, 65, 68, 71, 74, 77, 80, 83]);
});

test('the ukulele bank has nine samples, one every three semitones from 61 to 85', () => {
  expect(keys('ukulele')).toEqual([61, 64, 67, 70, 73, 76, 79, 82, 85]);
});

test("the ukulele's samples fall between the piano's and the mandolin's, so a pitch never takes the same rate from both", () => {
  const others = [...keys('piano'), ...keys('mandolin')].map((k) => k % 3);
  for (const key of keys('ukulele')) expect(others).not.toContain(key % 3);
  for (let midi = ukulele.range.lowest; midi <= ukulele.range.highest; midi++) {
    expect(bankSample('ukulele', midi).rate).not.toBeCloseTo(bankSample('piano', midi).rate, 10);
    expect(bankSample('ukulele', midi).rate).not.toBeCloseTo(bankSample('mandolin', midi).rate, 10);
  }
});

test('the recorder bank has nine samples, one every three semitones from 73 to 97', () => {
  expect(keys('recorder')).toEqual([73, 76, 79, 82, 85, 88, 91, 94, 97]);
});

test("every sounding pitch of the recorder, its written C4 to D6 an octave up (72 to 98), has a sample within a semitone in its bank, and none beyond", () => {
  expect(recorder.transposition).toBe(12);
  for (let midi = recorder.range.lowest + 12; midi <= recorder.range.highest + 12; midi++) {
    expect(() => bankSample('recorder', midi)).not.toThrow();
  }
  expect([recorder.range.lowest + 12, recorder.range.highest + 12]).toEqual([72, 98]);
  expect(() => bankSample('recorder', 71)).toThrow(RangeError);
  expect(() => bankSample('recorder', 99)).toThrow(RangeError);
});

/** A port that records each play with its sustain, if any. */
function sustainPort() {
  const plays: [SampleAsset, number, number | undefined, Sustain | undefined][] = [];
  const cancel = () => {};
  const port: AudioPort = {
    play: (sample, rate, delay, sustain) => {
      plays.push([sample, rate, delay, sustain]);
      return cancel;
    },
    hold: () => cancel,
    preload: () => {},
    prime: () => {},
    now: () => 0,
    latency: () => 0,
  };
  return { port, plays, cancel };
}

test("a recorder note given its length is held that long, its sample looping from 1 to 2 seconds; its cancel is the port's", () => {
  const { port, plays, cancel } = sustainPort();
  expect(LOOPS.recorder).toEqual({ loopStart: 1, loopEnd: 2 });
  expect(playNote(port, 'recorder', 85, 1.5, 16)).toBe(cancel);
  expect(plays).toEqual([[BANKS.recorder[85], 1, 1.5, { length: 16, loopStart: 1, loopEnd: 2 }]]);
});

test("a recorder whole note at 0.25x sounds its written length, sixteen seconds, at its own pitch an octave up", () => {
  const { port, plays } = sustainPort();
  // Written C5 (72) sounds C6 (84): the sample a semitone above it, 85, played a semitone down.
  const [note] = phraseEvents(parsePhrase("c''1"), recorder.transposition, 60 * 0.25);
  expect([note.midi, note.duration]).toEqual([84, 16]);
  playNote(port, 'recorder', note.midi, note.start, note.duration);
  expect(plays).toHaveLength(1);
  const [[sample, rate, delay, sustain]] = plays;
  expect(sample).toBe(BANKS.recorder[85]);
  expect(rate).toBeCloseTo(1 / SEMITONE, 12);
  expect(delay).toBe(0);
  expect(sustain).toEqual({ length: 16, ...LOOPS.recorder });
});

test("the recorder's loop is tools/build-bank.mjs's LOOP, inside its sample's sound before the sample's fade-out", () => {
  const tool = new TextDecoder().decode(readFileSync(`${__dirname}/../../../tools/build-bank.mjs`));
  const loop = tool.match(/const LOOP = \{ start: ([\d.]+), end: ([\d.]+),/)!;
  expect(LOOPS.recorder).toEqual({ loopStart: Number(loop[1]), loopEnd: Number(loop[2]) });
  const bank = tool.match(/\n  recorder: \{[\s\S]*?seconds: ([\d.]+),[\s\S]*?fade: ([\d.]+),/)!;
  const [seconds, fade] = [Number(bank[1]), Number(bank[2])];
  expect(seconds).toBe(2.5);
  expect(0).toBeLessThan(LOOPS.recorder.loopStart);
  expect(LOOPS.recorder.loopStart).toBeLessThan(LOOPS.recorder.loopEnd);
  expect(LOOPS.recorder.loopEnd).toBeLessThanOrEqual(seconds - fade);
});

test('a plucked or struck note given its length rings as its sample does, unsustained, and a recorder note given none (a tap) too', () => {
  const { port, plays } = sustainPort();
  playNote(port, 'mandolin', 62, 0.5, 4);
  playNote(port, 'piano', 60, 0.5, 4);
  playNote(port, 'ukulele', 64, 0.5, 4);
  playNote(port, 'recorder', 73);
  expect(plays.map((p) => p[3])).toEqual([undefined, undefined, undefined, undefined]);
  expect(Object.keys(LOOPS)).toEqual(['recorder']);
});

test('the guitar bank has sixteen samples, one every three semitones from 49 to 94', () => {
  expect(keys('guitar')).toEqual([49, 52, 55, 58, 61, 64, 67, 70, 73, 76, 79, 82, 85, 88, 91, 94]);
});

test("every pitch from C3 (48) to B6 (95), the NoteComb's F#3 (54) to B5 (83) among them, has a sample within a semitone in both the piano's and the guitar's bank", () => {
  for (const instrument of ['piano', 'guitar']) {
    for (let midi = 48; midi <= 95; midi++) expect(() => bankSample(instrument, midi)).not.toThrow();
  }
});

test('the guitar bank covers nothing below 48 or above 95', () => {
  expect(() => bankSample('guitar', 47)).toThrow(RangeError);
  expect(() => bankSample('guitar', 96)).toThrow(RangeError);
});

test("the guitar's samples fall between the piano's and the mandolin's", () => {
  const others = [...keys('piano'), ...keys('mandolin')].map((k) => k % 3);
  for (const key of keys('guitar')) expect(others).not.toContain(key % 3);
});

test("every pitch of each instrument's range has a sample within a semitone in its own bank", () => {
  for (const instrument of [piano, mandolin, ukulele]) {
    for (let midi = instrument.range.lowest; midi <= instrument.range.highest; midi++) {
      expect(() => bankSample(instrument.id, midi)).not.toThrow();
    }
  }
});

test('playNote plays each sample of each bank at once at its own pitch at rate 1', () => {
  for (const instrument of ['piano', 'mandolin', 'ukulele', 'recorder', 'guitar']) {
    for (const key of keys(instrument)) {
      const { port, calls } = fakePort();
      playNote(port, instrument, key);
      expect(calls).toEqual([[BANKS[instrument][key], 1, undefined]]);
    }
  }
});

test("the banks' samples fall between each other's, so a pitch never takes the same rate from both", () => {
  for (let midi = 55; midi <= 84; midi++) {
    expect(bankSample('mandolin', midi).rate).not.toBeCloseTo(bankSample('piano', midi).rate, 10);
  }
  expect(bankSample('mandolin', 57)).toEqual({ sample: BANKS.mandolin[56], rate: expect.closeTo(SEMITONE, 10) });
  expect(bankSample('piano', 57)).toEqual({ sample: BANKS.piano[57], rate: 1 });
});

test('bankSample shifts the nearest sample up or down a semitone', () => {
  const up = bankSample('piano', 61);
  expect(up.sample).toBe(BANKS.piano[60]);
  expect(up.rate).toBeCloseTo(SEMITONE, 10);
  const down = bankSample('mandolin', 61);
  expect(down.sample).toBe(BANKS.mandolin[62]);
  expect(down.rate).toBeCloseTo(1 / SEMITONE, 10);
});

test('bankSample covers a semitone beyond each end of a bank and no further', () => {
  expect(bankSample('piano', 38).sample).toBe(BANKS.piano[39]);
  expect(bankSample('piano', 38).rate).toBeCloseTo(1 / SEMITONE, 10);
  expect(bankSample('piano', 97).sample).toBe(BANKS.piano[96]);
  expect(bankSample('piano', 97).rate).toBeCloseTo(SEMITONE, 10);
  expect(() => bankSample('piano', 37)).toThrow(RangeError);
  expect(() => bankSample('piano', 98)).toThrow(RangeError);
  expect(bankSample('mandolin', 55).sample).toBe(BANKS.mandolin[56]);
  expect(bankSample('mandolin', 84).sample).toBe(BANKS.mandolin[83]);
  expect(() => bankSample('mandolin', 54)).toThrow(RangeError);
  expect(() => bankSample('mandolin', 85)).toThrow(RangeError);
});

test("bankSamples holds every sample a note of the instrument's range or a click plays, so nothing is decoded on a tap's path once the bank is primed", () => {
  for (const instrument of [piano, mandolin, ukulele]) {
    const primed = bankSamples(instrument.id);
    const { port, calls } = fakePort();
    for (let midi = instrument.range.lowest; midi <= instrument.range.highest; midi++) playNote(port, instrument.id, midi);
    playClick(port, false);
    playClick(port, true);
    for (const [sample] of calls) expect(primed).toContain(sample);
  }
});

test('bankSample throws a RangeError for an instrument with no bank', () => {
  expect(() => bankSample('kazoo', 60)).toThrow(RangeError);
});

// The piano as it was (session 118): session 115's sustain tone went, and a note is its sample alone.
test("a piano note in a pass starts its sample at its delay and nothing else; its cancel is the sample's", () => {
  const { port, calls, held } = fakePort();
  const cancelled = jest.fn();
  port.play = (sample, rate, delay) => {
    calls.push([sample, rate, delay]);
    return cancelled;
  };
  const cancel = playNote(port, 'piano', 61, 1.5);
  expect(calls).toEqual([[BANKS.piano[60], SEMITONE, 1.5]]);
  expect(held).toEqual([]);
  cancel();
  expect(cancelled).toHaveBeenCalledTimes(1);
});

test("playNote and playClick through the app's port, its samples failing to decode, return a Cancel and throw nothing", async () => {
  const unhandled = jest.fn();
  process.on('unhandledRejection', unhandled);
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    await jest.isolateModulesAsync(async () => {
      // A library whose every decode fails, as the phone's did for the 30 ms click (Demo 14's item 14).
      jest.doMock('react-native-audio-api', () => {
        const context = {
          currentTime: 0,
          state: 'running',
          destination: {},
          decodeAudioData: () => Promise.reject(new Error('Cannot decode audio data: unsupported or invalid audio format')),
          createBufferSource: jest.fn(),
        };
        return { AudioContext: jest.fn(() => context), AudioManager: { setSystemOptions: jest.fn() }, context };
      });
      const { audioApiPort } = require('../src/audio/audioApiPort') as typeof import('../src/audio/audioApiPort');
      const { playClick: click, playNote: note } = require('../src/audio/soundBank') as typeof import('../src/audio/soundBank');
      const cancels = [note(audioApiPort, 'piano', 60), note(audioApiPort, 'mandolin', 62, 0.5), click(audioApiPort, true)];
      await new Promise<void>((resolve) => setImmediate(resolve));
      for (const cancel of cancels) {
        expect(typeof cancel).toBe('function');
        expect(() => cancel()).not.toThrow();
      }
      const { context } = jest.requireMock('react-native-audio-api') as { context: { createBufferSource: jest.Mock } };
      expect(context.createBufferSource).not.toHaveBeenCalled();
    });
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(unhandled).not.toHaveBeenCalled();
  } finally {
    process.off('unhandledRejection', unhandled);
    warn.mockRestore();
    jest.dontMock('react-native-audio-api');
  }
});

// The click's file (session 114): the phone's decoder resamples without flushing its resampler at the end, so a
// file shorter than its warm-up decodes to nothing and the Metronome was never heard there.
// The app's types carry no Node: the test reads the file through Jest's require.
declare const __dirname: string;
const { readFileSync } = require('fs') as { readFileSync: (path: string) => Uint8Array };

test("the click's file is a 16-bit mono 44.1 kHz PCM WAV of half a second: its burst in the first 30 ms, then silence", () => {
  const file = readFileSync(`${__dirname}/../assets/sounds/click.wav`);
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const text = (at: number) => String.fromCharCode(...file.subarray(at, at + 4));
  expect([text(0), text(8), text(12), text(36)]).toEqual(['RIFF', 'WAVE', 'fmt ', 'data']);
  // PCM, mono, 44.1 kHz, 16 bits.
  expect([view.getUint16(20, true), view.getUint16(22, true), view.getUint32(24, true), view.getUint16(34, true)]).toEqual([1, 1, 44100, 16]);
  const frames = view.getUint32(40, true) / 2;
  expect(frames).toBe(22050);
  const sample = (i: number) => Math.abs(view.getInt16(44 + 2 * i, true)) / 32768;
  const peak = (from: number, to: number) => Math.max(...Array.from({ length: to - from }, (_, i) => sample(from + i)));
  const ms = (t: number) => Math.round((44100 * t) / 1000);
  expect(peak(0, ms(30))).toBeGreaterThan(0.5);
  expect(peak(ms(30), frames)).toBeLessThan(0.01);
  expect(peak(ms(50), frames)).toBe(0);
});
