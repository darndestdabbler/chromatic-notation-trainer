/** A bundled audio sample: what `require` of an audio asset gives. */
export type SampleAsset = number;

/** Cancels a sound that has not yet started; one already sounding is left to ring. */
export type Cancel = () => void;

/** Ends a held note, whether it has started or is sounding. */
export type Stop = () => void;

/** Seconds a pass is scheduled ahead of now, so its first sound is not late. */
export const LEAD = 0.05;

/**
 * The app's one seam to an audio library. A rate above 1 plays the sample
 * faster and higher, below 1 slower and lower: 2^(n/12) shifts it n
 * semitones.
 */
export interface AudioPort {
  /**
   * Starts the sample on the audio clock: at once when no delay is given (a
   * tap), else at `now()` + `LEAD` + `delay` (a pass's sound), so the plays of
   * one task keep their times.
   */
  play(sample: SampleAsset, rate: number, delay?: number): Cancel;
  /** Starts the sample at once, as a tap's play does, and sounds it until it ends or its Stop is called. */
  hold(sample: SampleAsset, rate: number): Stop;
  /**
   * A piano note's sustain: a soft organ-like tone at `frequency` Hz, started as `play` starts a sample (at once with
   * no delay, else `delay` into the task's pass), rising as the sample fades and held until its Stop or, given a
   * `length` in seconds, for that long; either way then released over a short fade.
   */
  tone(frequency: number, delay?: number, length?: number): Stop;
  /** Decodes each sample now, so its first `play` sounds without delay. */
  preload(samples: SampleAsset[]): void;
  /** Starts the audio output and, the first time, primes it, so the first sound pays no start-up. */
  prime(): void;
  /** The audio clock's time in seconds: one reading shared by every call and play of a task. */
  now(): number;
  /** Seconds from a sound's start on the audio clock to its being heard. */
  latency(): number;
}
