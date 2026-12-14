import { AudioContext, AudioManager } from 'react-native-audio-api';

import { LEAD } from '../src/audio/AudioPort';
import { audioApiPort, TONE_LEVEL, TONE_RELEASE, TONE_RISE } from '../src/audio/audioApiPort';

/** A buffer source that records how it was set up, started and stopped. */
function fakeSource() {
  return { buffer: null as unknown, playbackRate: { value: 1 }, connect: jest.fn(), start: jest.fn(), stop: jest.fn() };
}

jest.mock('react-native-audio-api', () => {
  const context = {
    currentTime: 0,
    sampleRate: 48000,
    baseLatency: undefined as number | undefined,
    outputLatency: 0.02 as number | undefined,
    state: 'running',
    destination: { destination: true },
    resume: jest.fn(() => Promise.resolve()),
    // A decoded buffer names the sample it was decoded from.
    decodeAudioData: jest.fn((input: unknown) => Promise.resolve({ decodedFrom: input })),
    createBufferSource: jest.fn(),
    // A made buffer names its channels, frames and rate.
    createBuffer: jest.fn((channels: number, frames: number, rate: number) => ({ channels, frames, rate })),
    // A tone's nodes: each records how it was set up, and its gain each automation call, in order.
    createPeriodicWave: jest.fn((real: Float32Array, imag: Float32Array) => ({ real: [...real], imag: [...imag] })),
    createOscillator: jest.fn(() => ({
      frequency: { value: 0 },
      setPeriodicWave: jest.fn(),
      connect: jest.fn(),
      start: jest.fn(),
      stop: jest.fn(),
    })),
    createGain: jest.fn(() => {
      const calls: [string, ...number[]][] = [];
      const record = (name: string) => jest.fn((...args: number[]) => calls.push([name, ...args]));
      return {
        calls,
        gain: {
          setValueAtTime: record('set'),
          linearRampToValueAtTime: record('ramp'),
          cancelScheduledValues: record('cancel'),
        },
        connect: jest.fn(),
      };
    }),
  };
  return {
    AudioContext: jest.fn(() => context),
    AudioManager: { setSystemOptions: jest.fn() },
    /** The one context, for the tests to read and set its clock. */
    fakeContext: context,
  };
});

const Context = AudioContext as unknown as jest.Mock;
const setSystemOptions = AudioManager.setSystemOptions as jest.Mock;

/** The context the mocked library makes. */
const context = () =>
  (
    jest.requireMock('react-native-audio-api') as {
      fakeContext: {
        currentTime: number;
        baseLatency: number | undefined;
        outputLatency: number | undefined;
        state: string;
        destination: unknown;
        resume: jest.Mock;
        decodeAudioData: jest.Mock;
        createBufferSource: jest.Mock;
        createOscillator: jest.Mock;
        createGain: jest.Mock;
        createPeriodicWave: jest.Mock;
      };
    }
  ).fakeContext;

/** Lets the decoding promises settle. */
const settle = () => new Promise<void>((resolve) => setImmediate(resolve));

let sources: ReturnType<typeof fakeSource>[];

beforeEach(() => {
  sources = [];
  context().createBufferSource.mockImplementation(() => {
    const source = fakeSource();
    sources.push(source);
    return source;
  });
  context().currentTime = 10;
});

// The port keeps its context and buffers for the app's life, so each test uses samples no other test has used.

test('the first use makes one context and sets the session to sound with the silent switch on, once', () => {
  audioApiPort.preload([1]);
  audioApiPort.play(1, 1);
  expect(Context).toHaveBeenCalledTimes(1);
  // Made for interactive latency: the lowest output latency the platform offers.
  expect(Context).toHaveBeenCalledWith({ latencyHint: 'interactive' });
  expect(setSystemOptions).toHaveBeenCalledTimes(1);
  expect(setSystemOptions).toHaveBeenCalledWith({ ios: { category: 'playback' } });
});

test('preload decodes each sample once, from its bundled asset', () => {
  const { decodeAudioData } = context();
  decodeAudioData.mockClear();
  audioApiPort.preload([101, 102]);
  audioApiPort.preload([101]);
  expect(decodeAudioData.mock.calls).toEqual([[101], [102]]);
});

test("a pass's play starts a source of the sample's buffer at the clock's time plus the lead plus its delay, at the rate", async () => {
  const { decodeAudioData, destination } = context();
  audioApiPort.preload([201]);
  decodeAudioData.mockClear();
  audioApiPort.play(201, 1.5, 2.25);
  await settle();
  expect(decodeAudioData).not.toHaveBeenCalled();
  expect(sources).toHaveLength(1);
  const [source] = sources;
  expect(source.buffer).toEqual({ decodedFrom: 201 });
  expect(source.playbackRate.value).toBe(1.5);
  expect(source.connect).toHaveBeenCalledWith(destination);
  expect(source.start.mock.calls[0][0]).toBeCloseTo(10 + LEAD + 2.25, 10);
});

test("a tap, a play with no delay, starts the sample at the clock's current time, not the task's shared now", async () => {
  const ctx = context();
  audioApiPort.play(301, 1, 1);
  ctx.currentTime = 10.5;
  audioApiPort.play(301, 1);
  await settle();
  expect(sources[1].start).toHaveBeenCalledWith(10.5);
});

test("a tap's note takes no look-ahead: its source starts at the fake clock's current time, not the lead after it", async () => {
  const ctx = context();
  audioApiPort.preload([351]);
  await settle();
  ctx.currentTime = 13.25;
  audioApiPort.play(351, 1);
  await settle();
  expect(sources[0].start).toHaveBeenCalledWith(13.25);
});

test('the lead is about 50 ms', () => {
  expect(LEAD).toBe(0.05);
});

test('a sample decoded after its time starts at once', async () => {
  const ctx = context();
  audioApiPort.play(401, 1, 0.5);
  ctx.currentTime = 11; // the decoding took a second
  await settle();
  expect(sources[0].start).toHaveBeenCalledWith(11);
});

test('cancel stops a sound not yet started and leaves one already started', async () => {
  const ctx = context();
  const later = audioApiPort.play(501, 1, 3);
  const now = audioApiPort.play(501, 1);
  await settle();
  ctx.currentTime = 11;
  later();
  now();
  expect(sources[0].stop).toHaveBeenCalledTimes(1);
  expect(sources[1].stop).not.toHaveBeenCalled();
});

test("hold starts the sample at the clock's current time at its rate, with no look-ahead", async () => {
  const ctx = context();
  audioApiPort.preload([1201]);
  await settle();
  ctx.currentTime = 14.5;
  audioApiPort.hold(1201, 1.25);
  await settle();
  expect(sources).toHaveLength(1);
  expect(sources[0].buffer).toEqual({ decodedFrom: 1201 });
  expect(sources[0].playbackRate.value).toBe(1.25);
  expect(sources[0].start).toHaveBeenCalledWith(14.5);
});

test("a held note's Stop stops it while it sounds", async () => {
  const ctx = context();
  const stop = audioApiPort.hold(1301, 1);
  await settle();
  ctx.currentTime = 11;
  expect(sources[0].stop).not.toHaveBeenCalled();
  stop();
  expect(sources[0].stop).toHaveBeenCalledTimes(1);
});

test("a held note stopped before its sample is decoded never starts", async () => {
  const stop = audioApiPort.hold(1401, 1);
  stop();
  await settle();
  expect(sources).toHaveLength(0);
});

test('the plays of one task share one origin on the clock, however far it moves between them; a later task reads it again', async () => {
  const ctx = context();
  audioApiPort.preload([701, 702]);
  await settle();
  audioApiPort.play(701, 1, 4);
  ctx.currentTime = 10.01;
  audioApiPort.play(702, 1.5, 4);
  await settle();
  const starts = sources.map((s) => s.start.mock.calls[0][0]);
  expect(starts[0]).toBeCloseTo(10 + LEAD + 4, 10);
  expect(starts[1]).toBe(starts[0]);
  ctx.currentTime = 12;
  audioApiPort.play(701, 1, 1);
  await settle();
  expect(sources[2].start.mock.calls[0][0]).toBeCloseTo(12 + LEAD + 1, 10);
});

test('a sound cancelled before its sample is decoded never starts', async () => {
  const cancel = audioApiPort.play(601, 1, 1);
  cancel();
  await settle();
  expect(sources).toHaveLength(0);
});

test("a sample that will not decode is silent, warned of once, and rejects nothing uncaught; another sample's play still starts", async () => {
  const ctx = context();
  const failed = new Error('Cannot decode audio data: unsupported or invalid audio format');
  ctx.decodeAudioData.mockImplementationOnce(() => Promise.reject(failed));
  const unhandled = jest.fn();
  process.on('unhandledRejection', unhandled);
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    audioApiPort.preload([1501]);
    audioApiPort.play(1501, 1);
    audioApiPort.play(1501, 1, 0.5);
    const stop = audioApiPort.hold(1501, 1);
    await settle();
    stop();
    expect(sources).toHaveLength(0);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]).toContain(failed);
    audioApiPort.play(1502, 1);
    await settle();
    expect(sources).toHaveLength(1);
    expect(sources[0].buffer).toEqual({ decodedFrom: 1502 });
    expect(warn).toHaveBeenCalledTimes(1);
    await settle();
    expect(unhandled).not.toHaveBeenCalled();
  } finally {
    process.off('unhandledRejection', unhandled);
    warn.mockRestore();
  }
});

// A piano note's sustain (session 115): a tone of a few harmonics through its own gain.
type FakeOscillator = { frequency: { value: number }; setPeriodicWave: jest.Mock; connect: jest.Mock; start: jest.Mock; stop: jest.Mock };
type FakeGain = { calls: [string, ...number[]][]; connect: jest.Mock };

/** The last tone's oscillator and gain. */
function lastTone() {
  const ctx = context();
  const oscillator = ctx.createOscillator.mock.results.at(-1)!.value as FakeOscillator;
  const gain = ctx.createGain.mock.results.at(-1)!.value as FakeGain;
  return { oscillator, gain };
}

/** A gain's calls with their numbers rounded, so sums of times compare. */
const rounded = (calls: [string, ...number[]][]) =>
  calls.map(([name, ...args]) => [name, ...args.map((n) => Math.round(n * 1e6) / 1e6)]);

test('a held tone starts at once at its frequency, a few harmonics through its gain, rising from silence to its soft level', () => {
  const ctx = context();
  ctx.currentTime = 30;
  audioApiPort.tone(261.63);
  const { oscillator, gain } = lastTone();
  expect(oscillator.frequency.value).toBe(261.63);
  // The wave's sine terms are the harmonics, the fundamental the loudest, a few and falling.
  const wave = oscillator.setPeriodicWave.mock.calls[0][0] as { real: number[]; imag: number[] };
  expect(wave.real.every((r) => r === 0)).toBe(true);
  expect(wave.imag[0]).toBe(0);
  expect(wave.imag.slice(1).length).toBeGreaterThanOrEqual(3);
  expect(wave.imag.slice(1)).toEqual([...wave.imag.slice(1)].sort((a, b) => b - a));
  expect(oscillator.connect).toHaveBeenCalledWith(gain);
  expect(gain.connect).toHaveBeenCalledWith(ctx.destination);
  expect(oscillator.start).toHaveBeenCalledWith(30);
  expect(rounded(gain.calls)).toEqual([
    ['set', 0, 30],
    ['ramp', TONE_LEVEL, 30 + TONE_RISE],
  ]);
  // Softer than the attack, a sample's peak near 1; rising about as the sample fades; released quickly.
  expect(TONE_LEVEL).toBeLessThan(0.25);
  expect(TONE_RISE).toBeGreaterThan(0.2);
  expect(TONE_RELEASE).toBeCloseTo(0.1, 5);
  expect(oscillator.stop).not.toHaveBeenCalled();
});

test("a held tone's Stop ramps it down from the level it has then over the release and stops it, once", () => {
  const ctx = context();
  ctx.currentTime = 40;
  const stop = audioApiPort.tone(440);
  const { oscillator, gain } = lastTone();
  // Half-way up its rise.
  ctx.currentTime = 40 + TONE_RISE / 2;
  stop();
  stop();
  expect(rounded(gain.calls.slice(2))).toEqual(
    rounded([
      ['cancel', 40 + TONE_RISE / 2],
      ['set', TONE_LEVEL / 2, 40 + TONE_RISE / 2],
      ['ramp', 0, 40 + TONE_RISE / 2 + TONE_RELEASE],
    ]),
  );
  expect(oscillator.stop).toHaveBeenCalledTimes(1);
  expect(oscillator.stop.mock.calls[0][0]).toBeCloseTo(40 + TONE_RISE / 2 + TONE_RELEASE, 10);
});

test("a tone of a length starts with the pass's delay, is held for its length and no longer, then released and stopped", async () => {
  const ctx = context();
  await settle();
  ctx.currentTime = 50;
  const stop = audioApiPort.tone(440, 2, 4);
  const { oscillator, gain } = lastTone();
  const at = 50 + LEAD + 2;
  expect(oscillator.start.mock.calls[0][0]).toBeCloseTo(at, 10);
  expect(rounded(gain.calls)).toEqual(
    rounded([
      ['set', 0, at],
      ['ramp', TONE_LEVEL, at + TONE_RISE],
      ['set', TONE_LEVEL, at + 4],
      ['ramp', 0, at + 4 + TONE_RELEASE],
    ]),
  );
  expect(oscillator.stop).toHaveBeenCalledTimes(1);
  expect(oscillator.stop.mock.calls[0][0]).toBeCloseTo(at + 4 + TONE_RELEASE, 10);
  // Stopped after its end, it is left to its own release.
  ctx.currentTime = at + 4.05;
  stop();
  expect(gain.calls).toHaveLength(4);
  expect(oscillator.stop).toHaveBeenCalledTimes(1);
});

test('a tone of a length stopped before its end (a pass left) is released from then, its one stop kept', async () => {
  const ctx = context();
  await settle();
  ctx.currentTime = 60;
  const stop = audioApiPort.tone(440, 0, 4);
  const { oscillator, gain } = lastTone();
  const at = 60 + LEAD;
  ctx.currentTime = at + 1;
  stop();
  expect(rounded(gain.calls.slice(4))).toEqual(
    rounded([
      ['cancel', at + 1],
      ['set', TONE_LEVEL, at + 1],
      ['ramp', 0, at + 1 + TONE_RELEASE],
    ]),
  );
  expect(oscillator.stop).toHaveBeenCalledTimes(1);
});

test("a short note's tone rises only for its length, to the level its rise has reached then", async () => {
  const ctx = context();
  await settle();
  ctx.currentTime = 70;
  audioApiPort.tone(440, 0, TONE_RISE / 4);
  const { gain } = lastTone();
  const at = 70 + LEAD;
  expect(rounded(gain.calls.slice(0, 2))).toEqual(
    rounded([
      ['set', 0, at],
      ['ramp', TONE_LEVEL / 4, at + TONE_RISE / 4],
    ]),
  );
});

test('prime plays one silent frame through the output, once however often it is called', () => {
  const { destination } = context();
  audioApiPort.prime();
  audioApiPort.prime();
  audioApiPort.prime();
  expect(sources).toHaveLength(1);
  const [source] = sources;
  expect(source.buffer).toEqual({ channels: 1, frames: 1, rate: 48000 });
  expect(source.connect).toHaveBeenCalledWith(destination);
  expect(source.start).toHaveBeenCalledWith(10);
});

test('prime resumes a suspended context', () => {
  const ctx = context();
  ctx.resume.mockClear();
  ctx.state = 'suspended';
  audioApiPort.prime();
  ctx.state = 'running';
  expect(ctx.resume).toHaveBeenCalledTimes(1);
});

test("now reads the clock once a task, the origin a pass's plays share", async () => {
  const ctx = context();
  await settle();
  expect(audioApiPort.now()).toBe(10);
  ctx.currentTime = 10.02;
  expect(audioApiPort.now()).toBe(10);
  audioApiPort.play(801, 1, 0);
  await settle();
  expect(sources[0].start.mock.calls[0][0]).toBeCloseTo(10 + LEAD, 10);
  expect(audioApiPort.now()).toBe(10.02);
});

test("latency is the context's output latency, 0 when the platform gives none", () => {
  const ctx = context();
  expect(audioApiPort.latency()).toBe(0.02);
  ctx.outputLatency = undefined;
  expect(audioApiPort.latency()).toBe(0);
  ctx.outputLatency = 0.02;
});

test("once the samples are preloaded, the first tap's note is scheduled at the tap's clock time, no later than a later tap's, with nothing decoded on its path", async () => {
  const ctx = context();
  audioApiPort.preload([901, 902]);
  await settle();
  ctx.decodeAudioData.mockClear();
  ctx.currentTime = 20;
  audioApiPort.play(901, 1);
  await settle();
  ctx.currentTime = 21;
  audioApiPort.play(902, 1);
  await settle();
  expect(ctx.decodeAudioData).not.toHaveBeenCalled();
  const [first, later] = sources.map((s) => s.start.mock.calls[0][0] as number);
  expect(first).toBe(20);
  expect(first - 20).toBeLessThanOrEqual(later - 21);
});

test("tapToSound: none before a tap, then the last ten taps' average of each tap's scheduling delay plus the reported latency; a pass's sounds add nothing", async () => {
  let port!: typeof import('../src/audio/audioApiPort');
  // A port of its own, so no other test's taps are in its figure.
  jest.isolateModules(() => {
    port = require('../src/audio/audioApiPort') as typeof import('../src/audio/audioApiPort');
  });
  const ctx = context();
  ctx.baseLatency = 0.01;
  try {
    expect(port.tapToSound()).toBeUndefined();
    port.audioApiPort.preload([1101]);
    await settle();
    // A tap started at the clock's time: only the reported latency, 0.01 + 0.02.
    port.audioApiPort.play(1101, 1);
    await settle();
    expect(port.tapToSound()!.seconds).toBeCloseTo(0.03, 10);
    expect(port.tapToSound()!.taps).toBe(1);
    // A pass's play adds nothing.
    port.audioApiPort.play(1101, 1, 0.5);
    await settle();
    expect(port.tapToSound()!.taps).toBe(1);
    // A tap whose decode settles after the clock moved on 0.05 counts that wait: 0.08, averaged with 0.03.
    port.audioApiPort.play(1102, 1);
    ctx.currentTime = 10.05;
    await settle();
    expect(port.tapToSound()!.seconds).toBeCloseTo((0.03 + 0.08) / 2, 10);
    // Ten more taps at the clock's time: the slow one is no longer counted.
    for (let i = 0; i < 10; i++) port.audioApiPort.play(1101, 1);
    await settle();
    expect(port.tapToSound()).toEqual({ seconds: expect.closeTo(0.03, 10), taps: 10 });
  } finally {
    ctx.baseLatency = undefined;
  }
});

test('on a page, a context the browser keeps suspended is resumed on the first touch of the page, before any play', () => {
  const listeners = new Map<string, () => void>();
  const addEventListener = jest.fn((type: string, listener: () => void, _capture: boolean) => listeners.set(type, listener));
  const global = globalThis as { document?: unknown };
  global.document = { addEventListener };
  try {
    jest.isolateModules(() => {
      // A page's own port and context, made with the document there.
      const { audioApiPort: port } = require('../src/audio/audioApiPort') as typeof import('../src/audio/audioApiPort');
      const ctx = context();
      ctx.state = 'suspended';
      // The screen opens: its preload and prime come before any gesture, which the browser ignores.
      port.preload([1001]);
      port.prime();
      ctx.resume.mockClear();
      expect(addEventListener.mock.calls.map(([type, , capture]) => [type, capture])).toEqual([
        ['pointerdown', true],
        ['pointerup', true],
        ['keydown', true],
      ]);
      listeners.get('pointerdown')!();
      expect(ctx.resume).toHaveBeenCalledTimes(1);
      ctx.state = 'running';
      listeners.get('pointerup')!();
      listeners.get('keydown')!();
      expect(ctx.resume).toHaveBeenCalledTimes(1);
    });
  } finally {
    delete global.document;
  }
});
