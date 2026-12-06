import { Asset } from 'expo-asset';
import { Platform } from 'react-native';
import { AudioContext, AudioManager, type AudioBuffer } from 'react-native-audio-api';

import { LEAD, type AudioPort, type SampleAsset } from './AudioPort';

let context: AudioContext | undefined;
/** Whether the silent primer has been played. */
let primed = false;
/** The clock's time the plays of the current task count their delays from, so a pass's sounds share one origin. */
let origin: number | undefined;
/** Each sample's buffer, decoded once on preload or first use and kept. */
const buffers = new Map<SampleAsset, Promise<AudioBuffer>>();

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

/** The one audio context, made on first use, with the session set to sound with the silent switch on, and started. */
function audio(): AudioContext {
  if (!context) {
    // Sound even with the phone's silent switch on: the student asked for it.
    AudioManager.setSystemOptions({ ios: { category: 'playback' } });
    context = new AudioContext();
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

/** The sample decoded: native decodes the bundled asset itself, the web fetches its URL. */
function bufferFor(sample: SampleAsset): Promise<AudioBuffer> {
  let buffer = buffers.get(sample);
  if (!buffer) {
    buffer = audio().decodeAudioData(Platform.OS === 'web' ? Asset.fromModule(sample).uri : sample);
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
    const ctx = audio();
    const at = delay === undefined ? ctx.currentTime : now(ctx) + LEAD + delay;
    let source: ReturnType<AudioContext['createBufferSource']> | undefined;
    let cancelled = false;
    void bufferFor(sample).then((buffer) => {
      if (cancelled) return;
      source = ctx.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = rate;
      source.connect(ctx.destination);
      // A sample decoded after its time starts at once.
      source.start(Math.max(at, ctx.currentTime));
    });
    return () => {
      cancelled = true;
      if (source && ctx.currentTime < at) source.stop();
    };
  },
};
