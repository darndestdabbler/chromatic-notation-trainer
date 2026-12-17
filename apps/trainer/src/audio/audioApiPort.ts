import { Asset } from 'expo-asset';
import { Platform } from 'react-native';
import { AudioContext, AudioManager, type AudioBuffer } from 'react-native-audio-api';

import { LEAD, type AudioPort, type Cancel, type SampleAsset, type Sustain } from './AudioPort';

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
  play(sample, rate, delay, sustain) {
    return startSource(sample, rate, delay, sustain !== undefined, sustain);
  },
  hold(sample, rate) {
    return startSource(sample, rate, undefined, true);
  },
};

/** Seconds a sustained note takes to fade out at its end, or when cancelled, so it ends without a click. */
export const RELEASE = 0.05;

/**
 * Starts a source of the sample: at once with no delay (a tap's or a held note), else `delay` into the task's pass.
 * Given a sustain (the recorder's notes, session 122), the source loops over its loop points through a gain that
 * releases it at the length's end. What it returns stops a sound not yet started and, if `held`, one already
 * sounding too: a sustained note released from then.
 */
function startSource(sample: SampleAsset, rate: number, delay: number | undefined, held: boolean, sustain?: Sustain): Cancel {
  const ctx = audio();
  const called = ctx.currentTime;
  // A tap starts at the clock's current time, with no look-ahead; only a pass's sounds take the lead.
  const at = delay === undefined ? called : now(ctx) + LEAD + delay;
  let source: ReturnType<AudioContext['createBufferSource']> | undefined;
  let gain: ReturnType<AudioContext['createGain']> | undefined;
  /** A sustained note's end on the clock, once it is scheduled. */
  let end = Infinity;
  let cancelled = false;
  void bufferFor(sample).then((buffer) => {
    if (cancelled || !buffer) return;
    source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    // A sample decoded after its time starts at once.
    const start = Math.max(at, ctx.currentTime);
    if (sustain) {
      // Held for its length from its time, the loop repeating until then, then released.
      source.loop = true;
      source.loopStart = sustain.loopStart;
      source.loopEnd = sustain.loopEnd;
      gain = ctx.createGain();
      source.connect(gain);
      gain.connect(ctx.destination);
      end = Math.max(at + sustain.length, start);
      gain.gain.setValueAtTime(1, end);
      gain.gain.linearRampToValueAtTime(0, end + RELEASE);
      source.start(start);
      source.stop(end + RELEASE);
    } else {
      source.connect(ctx.destination);
      source.start(start);
    }
    // Only a tap's note counts toward the tap to sound; a pass's sounds are scheduled ahead on purpose.
    if (delay === undefined) recordTap(ctx, called, start);
  });
  return () => {
    cancelled = true;
    if (!source || !(held || ctx.currentTime < at)) return;
    const t = ctx.currentTime;
    // A sustained note already released at its end is left to fade.
    if (t >= end) return;
    if (gain && t >= at) {
      // A sustained note sounding is released from now, not cut.
      gain.gain.cancelScheduledValues(t);
      gain.gain.setValueAtTime(1, t);
      gain.gain.linearRampToValueAtTime(0, t + RELEASE);
      source.stop(t + RELEASE);
    } else {
      source.stop();
    }
  };
}
