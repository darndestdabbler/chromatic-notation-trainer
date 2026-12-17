import { AudioContext, AudioManager } from 'react-native-audio-api';

import { LEAD } from '../src/audio/AudioPort';
import { audioApiPort, RELEASE } from '../src/audio/audioApiPort';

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
    // A gain node whose gain records its scheduled values.
    createGain: jest.fn(() => ({
      connect: jest.fn(),
      gain: { setValueAtTime: jest.fn(), linearRampToValueAtTime: jest.fn(), cancelScheduledValues: jest.fn() },
    })),
    // A made buffer names its channels, frames and rate.
    createBuffer: jest.fn((channels: number, frames: number, rate: number) => ({ channels, frames, rate })),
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
        createGain: jest.Mock;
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

// The recorder's notes held (session 122): a play given a sustain plays its attack, then loops, and ends at its length.
// Session 126: the attack and the loop are two sources, since the native source given loop points jumps to the
// loop's start from its first frame (Demo 15's slow, garbled recorder).
const SUSTAIN = { length: 16, loopStart: 1, loopEnd: 2 };

/** The gain node the context made last, for a sustained play. */
const lastGain = () => {
  const { results } = context().createGain.mock;
  return results[results.length - 1].value as {
    connect: jest.Mock;
    gain: { setValueAtTime: jest.Mock; linearRampToValueAtTime: jest.Mock; cancelScheduledValues: jest.Mock };
  };
};

type LoopingSource = ReturnType<typeof fakeSource> & { loop?: boolean; loopStart?: number; loopEnd?: number };

test("a play given a sustain plays its sample's attack once to the loop's start, then loops from there to the loop's end, both through a gain released at its length's end", async () => {
  const { destination } = context();
  audioApiPort.play(1601, 1.25, 0.5, SUSTAIN);
  await settle();
  expect(sources).toHaveLength(2);
  const [attack, loop] = sources as LoopingSource[];
  const gain = lastGain();
  expect(gain.connect).toHaveBeenCalledWith(destination);
  const start = 10 + LEAD + 0.5;
  const end = start + 16;
  // The attack: the sample from its start, not looping, stopped where it reaches the loop's start at its rate.
  const join = start + 1 / 1.25;
  expect(attack.buffer).toEqual({ decodedFrom: 1601 });
  expect(attack.loop).toBeUndefined();
  expect(attack.playbackRate.value).toBe(1.25);
  expect(attack.connect).toHaveBeenCalledWith(gain);
  expect(attack.start.mock.calls[0]).toEqual([start]);
  expect(attack.stop.mock.calls[0][0]).toBeCloseTo(join, 10);
  // The loop: the same buffer, started there with the loop's start as its offset, so no source starts before its loop.
  expect(loop.buffer).toEqual({ decodedFrom: 1601 });
  expect([loop.loop, loop.loopStart, loop.loopEnd]).toEqual([true, 1, 2]);
  expect(loop.playbackRate.value).toBe(1.25);
  expect(loop.connect).toHaveBeenCalledWith(gain);
  expect(loop.start.mock.calls[0][0]).toBeCloseTo(join, 10);
  expect(loop.start.mock.calls[0][1]).toBe(1);
  // Held at full level to its length's end, then faded over the release, and stopped when it is silent.
  expect(gain.gain.setValueAtTime.mock.calls[0][0]).toBe(1);
  expect(gain.gain.setValueAtTime.mock.calls[0][1]).toBeCloseTo(end, 10);
  expect(gain.gain.linearRampToValueAtTime.mock.calls[0][0]).toBe(0);
  expect(gain.gain.linearRampToValueAtTime.mock.calls[0][1]).toBeCloseTo(end + RELEASE, 10);
  expect(loop.stop.mock.calls[0][0]).toBeCloseTo(end + RELEASE, 10);
});

test('a whole note at 0.25x, sixteen seconds, sounds its attack and then its loop to its end, the loop joining the attack at the rate', async () => {
  // At a rate under 1 the attack takes longer on the clock: the loop starts where the attack has played to the loop's start.
  audioApiPort.play(1651, 2 ** (-1 / 12), 0, SUSTAIN);
  await settle();
  const [attack, loop] = sources as LoopingSource[];
  const start = 10 + LEAD;
  const join = start + 1 / 2 ** (-1 / 12);
  expect(attack.stop.mock.calls[0][0]).toBeCloseTo(join, 10);
  expect(loop.start.mock.calls[0][0]).toBeCloseTo(join, 10);
  expect(loop.stop.mock.calls[0][0]).toBeCloseTo(start + 16 + RELEASE, 10);
});

test("a sustained note ended before its attack reaches the loop's start is its attack alone, released at its end", async () => {
  audioApiPort.play(1661, 1, 0, { length: 0.5, loopStart: 1, loopEnd: 2 });
  await settle();
  expect(sources).toHaveLength(1);
  const [attack] = sources as LoopingSource[];
  expect(attack.loop).toBeUndefined();
  expect(attack.stop.mock.calls[0][0]).toBeCloseTo(10 + LEAD + 0.5 + RELEASE, 10);
});

test('a play with no sustain neither loops nor stops at a length: it plays its sample once, as before', async () => {
  const { destination } = context();
  audioApiPort.play(1701, 1, 0.5);
  await settle();
  expect(sources).toHaveLength(1);
  const [source] = sources as LoopingSource[];
  expect(source.loop).toBeUndefined();
  expect(source.connect).toHaveBeenCalledWith(destination);
  expect(source.stop).not.toHaveBeenCalled();
});

test('a sustained note cancelled while it sounds is released from then, not left to loop; one cancelled before it starts never sounds', async () => {
  const ctx = context();
  const sounding = audioApiPort.play(1801, 1, 0.5, SUSTAIN);
  await settle();
  ctx.currentTime = 12;
  sounding();
  const gain = lastGain();
  expect(gain.gain.cancelScheduledValues).toHaveBeenCalledWith(12);
  expect(gain.gain.linearRampToValueAtTime.mock.calls.at(-1)).toEqual([0, 12 + RELEASE]);
  // The loop is released from now; the attack, already done, still stops where the loop took over.
  expect(sources[0].stop.mock.calls.at(-1)![0]).toBeCloseTo(10 + LEAD + 0.5 + 1, 10);
  expect(sources[1].stop.mock.calls.at(-1)).toEqual([12 + RELEASE]);
  const later = audioApiPort.play(1801, 1, 30, SUSTAIN);
  await settle();
  later();
  expect(sources[2].stop.mock.calls.at(-1)).toEqual([]);
  expect(sources[3].stop.mock.calls.at(-1)).toEqual([]);
});

test('a sustained note cancelled in its attack is released from then, and its loop, not yet started, never sounds', async () => {
  const ctx = context();
  const cancel = audioApiPort.play(1851, 1, 0, SUSTAIN);
  await settle();
  ctx.currentTime = 10.5;
  cancel();
  expect(sources[0].stop.mock.calls.at(-1)).toEqual([10.5 + RELEASE]);
  expect(sources[1].stop.mock.calls.at(-1)).toEqual([10.5 + RELEASE]);
  // Before the loop's own start, 10 + LEAD + 1: so it never sounds.
  expect(10.5 + RELEASE).toBeLessThan(sources[1].start.mock.calls[0][0]);
});

test('a sustained note cancelled after its end is left to its release', async () => {
  const ctx = context();
  const cancel = audioApiPort.play(1901, 1, 0, { length: 1, loopStart: 1, loopEnd: 2 });
  await settle();
  const stops = sources.map((s) => s.stop.mock.calls.length);
  ctx.currentTime = 20;
  cancel();
  expect(lastGain().gain.cancelScheduledValues).not.toHaveBeenCalled();
  expect(sources.map((s) => s.stop.mock.calls.length)).toEqual(stops);
});
