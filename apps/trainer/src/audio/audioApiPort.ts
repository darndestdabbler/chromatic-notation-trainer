import { Asset } from 'expo-asset';
import { Platform } from 'react-native';
import { AudioContext, AudioManager, type AudioBuffer } from 'react-native-audio-api';

import { LEAD, type AudioPort, type Cancel, type SampleAsset, type Stop } from './AudioPort';

let context: AudioContext | undefined;
/** Whether the silent primer has been played. */
let primed = false;
/** The clock's time the plays of the current task count their delays from, so a pass's sounds share one origin. */
let origin: number | undefined;
/** Each sample's buffer, decoded once on preload or first use and kept; none for a sample that would not decode. */
const buffers = new Map<SampleAsset, Promise<AudioBuffer | undefined>>();

/*
 * The tap to sound the app can see. A tap's figure is the time from its play's
 * call to its note's start on the audio clock (the scheduling delay, a decode's
 * wait included) plus the latency the context reports for its output (its base
 * and output latency, each 0 where the platform gives none). It starts at the
 * play's call, not at the finger's arrival on the glass, so the touch system's
 * own delay is not in it; and the output's latency is the one reported, not one
 * measured at the speaker.
 */
/** How many of the last taps the figure is averaged over. */
const TAPS_KEPT = 10;
/** The last taps' figures in seconds, the oldest first. */
const taps: number[] = [];

/** The last taps' tap to sound: their average in seconds and how many they are; none before a tap. */
export function tapToSound(): { seconds: number; taps: number } | undefined {
  if (taps.length === 0) return undefined;
  return { seconds: taps.reduce((a, b) => a + b, 0) / taps.length, taps: taps.length };
}

/** Keeps a tap's figure: its note's start less its play's call on the clock, plus the output latency reported. */
function recordTap(ctx: AudioContext, called: number, start: number) {
  taps.push(start - called + (ctx.baseLatency || 0) + (ctx.outputLatency || 0));
  if (taps.length > TAPS_KEPT) taps.shift();
}

/*
 * The first tap's note on the web (Demo 9 measured 250 ms or more): a browser
 * makes the context suspended until the page is used, and it used to be resumed
 * only on the tap's own pointer-up, so the first note waited for the browser to
 * start the audio output. Decoding was never on that path: the web fetches and
 * decodes each sample in an offline context, which needs no gesture, when the
 * screen opens. So on a page the context is resumed on the first touch of it
 * (pointer-down too, which a mouse press allows before the press ends), and the
 * first note is scheduled as any later one is.
 */

/** Resumes the context if the browser has kept it suspended: on each touch of the page, the first the one that counts. */
function wake() {
  if (context?.state === 'suspended') void context.resume();
}

/*
 * The tap to sound on the phone (session 80): the touch instrument waits on it
 * being under 30 ms. Causes found on a tap's path:
 * - The context's own latency: made without a hint, a context may take a
 *   larger output buffer than a tap needs. It is made for interactive
 *   latency, the lowest output latency the platform offers.
 * - Look-ahead: a pass's sounds are scheduled LEAD ahead so the first is not
 *   late; a tap's note takes none, started at the clock's current time.
 * - The press's release: the note sounded on the finger's lift, so the
 *   whole stay on the glass was on the path. The screen takes a note tap on
 *   the touch's down (src/app/index.tsx).
 */

/** The one audio context, made on first use, with the session set to sound with the silent switch on, and started. */
function audio(): AudioContext {
  if (!context) {
    // Sound even with the phone's silent switch on: the student asked for it.
    AudioManager.setSystemOptions({ ios: { category: 'playback' } });
    // The lowest output latency the platform offers: a tap's note is heard as soon as it can be.
    context = new AudioContext({ latencyHint: 'interactive' });
    if (typeof document !== 'undefined') {
      for (const type of ['pointerdown', 'pointerup', 'keydown']) document.addEventListener(type, wake, true);
    }
  }
  wake();
  return context;
}

/** The clock's time now, read once a task: every play of the task counts from it. */
function now(ctx: AudioContext): number {
  if (origin === undefined) {
    origin = ctx.currentTime;
    queueMicrotask(() => {
      origin = undefined;
    });
  }
  return origin;
}

/*
 * A sample that will not decode (Demo 14's item 14, "Uncaught (in promise)
 * Error: Cannot decode audio data: unsupported or invalid audio format"). The
 * words are the audio library's own native decoder's (AudioDecoding.cpp), not a
 * browser's, and the "(in promise, id:…)" is React Native's report of an
 * unhandled rejection: the phone's error, seen in the console the dev server
 * opens in a browser. The file was the metronome's click, 30 ms long, which the
 * Android decoder's resampler swallowed whole (session 114 padded it to half a
 * second). Whatever the file, a failed decode is caught here: the sample's
 * notes are silent, the failure is warned of once, and no play rejects.
 */

/** The sample decoded: native decodes the bundled asset itself, the web fetches its URL; none if it will not decode. */
function bufferFor(sample: SampleAsset): Promise<AudioBuffer | undefined> {
  let buffer = buffers.get(sample);
  if (!buffer) {
    buffer = audio()
      .decodeAudioData(Platform.OS === 'web' ? Asset.fromModule(sample).uri : sample)
      .catch((error: unknown) => {
        console.warn(`Sample ${String(sample)} will not decode, its notes are silent:`, error);
        return undefined;
      });
    buffers.set(sample, buffer);
  }
  return buffer;
}

/** AudioPort through react-native-audio-api: Web Audio on iOS, Android and the web, scheduled on the audio clock. */
export const audioApiPort: AudioPort = {
  preload(samples) {
    samples.forEach(bufferFor);
  },
  prime() {
    const ctx = audio();
    if (primed) return;
    primed = true;
    // One silent frame through the output the notes take wakes it before the first note.
    const source = ctx.createBufferSource();
    source.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
    source.connect(ctx.destination);
    source.start(ctx.currentTime);
  },
  now() {
    return now(audio());
  },
  latency() {
    return audio().outputLatency || 0;
  },
  play(sample, rate, delay) {
    return startSource(sample, rate, delay, false);
  },
  hold(sample, rate) {
    return startSource(sample, rate, undefined, true);
  },
  tone(frequency, delay, length) {
    return startTone(frequency, delay, length);
  },
};

/*
 * A piano note's sustain (Demo 14's test 12): its sample's attack fades within
 * a second or so, so under it a soft tone of a few harmonics, like an organ's,
 * rises as the sample fades and is held while the note is.
 */
/** The tone's level held, against a sample's peak near 1: clearly softer than the attack. */
export const TONE_LEVEL = 0.12;
/** Seconds the tone takes to rise to its level, about as the piano's sample fades. */
export const TONE_RISE = 0.6;
/** Seconds the tone takes to fade out when its note ends. */
export const TONE_RELEASE = 0.1;
/** The tone's harmonics' amplitudes, the fundamental first: a few, falling off, as an organ's flute stop. */
const HARMONICS = [1, 0.5, 0.25, 0.12];

/** The tone's wave, made once a context: its sine terms are the harmonics. */
let wave: ReturnType<AudioContext['createPeriodicWave']> | undefined;

/** Starts a tone through its own gain: its envelope scheduled on the clock, its Stop releasing it from then. */
function startTone(frequency: number, delay: number | undefined, length: number | undefined): Stop {
  const ctx = audio();
  const at = delay === undefined ? ctx.currentTime : now(ctx) + LEAD + delay;
  wave ??= ctx.createPeriodicWave(new Float32Array(HARMONICS.length + 1), new Float32Array([0, ...HARMONICS]));
  const oscillator = ctx.createOscillator();
  oscillator.setPeriodicWave(wave);
  oscillator.frequency.value = frequency;
  const gain = ctx.createGain();
  oscillator.connect(gain);
  gain.connect(ctx.destination);
  /** The envelope's level at a time, before any release: silent, rising, then held. */
  const level = (t: number) => (t <= at ? 0 : TONE_LEVEL * Math.min(1, (t - at) / TONE_RISE));
  /** Fades the tone out from a time: from the level it has then to silence. */
  const release = (from: number) => {
    gain.gain.setValueAtTime(level(from), from);
    gain.gain.linearRampToValueAtTime(0, from + TONE_RELEASE);
  };
  const rise = at + Math.min(TONE_RISE, length ?? TONE_RISE);
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(level(rise), rise);
  oscillator.start(at);
  // Given a length, the release is scheduled now, and the oscillator's one stop with it.
  const end = length === undefined ? undefined : at + length;
  if (end !== undefined) {
    release(end);
    oscillator.stop(end + TONE_RELEASE);
  }
  let stopped = false;
  return () => {
    const t = ctx.currentTime;
    // A tone already released at its length's end is left to fade.
    if (stopped || (end !== undefined && t >= end)) return;
    stopped = true;
    gain.gain.cancelScheduledValues(t);
    release(t);
    // A tone of a length keeps the stop it was given, silent after this release.
    if (end === undefined) oscillator.stop(t + TONE_RELEASE);
  };
}

/**
 * Starts a source of the sample: at once with no delay (a tap's or a held note), else `delay` into the task's pass.
 * What it returns stops a sound not yet started and, if `held`, one already sounding too.
 */
function startSource(sample: SampleAsset, rate: number, delay: number | undefined, held: boolean): Cancel {
  const ctx = audio();
  const called = ctx.currentTime;
  // A tap starts at the clock's current time, with no look-ahead; only a pass's sounds take the lead.
  const at = delay === undefined ? called : now(ctx) + LEAD + delay;
  let source: ReturnType<AudioContext['createBufferSource']> | undefined;
  let cancelled = false;
  void bufferFor(sample).then((buffer) => {
    if (cancelled || !buffer) return;
    source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    source.connect(ctx.destination);
    // A sample decoded after its time starts at once.
    const start = Math.max(at, ctx.currentTime);
    source.start(start);
    // Only a tap's note counts toward the tap to sound; a pass's sounds are scheduled ahead on purpose.
    if (delay === undefined) recordTap(ctx, called, start);
  });
  return () => {
    cancelled = true;
    if (source && (held || ctx.currentTime < at)) source.stop();
  };
}
