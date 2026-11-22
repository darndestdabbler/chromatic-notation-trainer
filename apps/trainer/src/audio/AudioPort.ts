/** A bundled audio sample: what `require` of an audio asset gives. */
export type SampleAsset = number;

/** Cancels a sound that has not yet started; one already sounding is left to ring. */
export type Cancel = () => void;

/**
 * The app's one seam to an audio library. A rate above 1 plays the sample
 * faster and higher, below 1 slower and lower: 2^(n/12) shifts it n
 * semitones.
 */
export interface AudioPort {
  /**
   * Starts the sample `delay` seconds from now (at once unless given) on the
   * audio clock; the plays of one task share one now, so a pass keeps its times.
   */
  play(sample: SampleAsset, rate: number, delay?: number): Cancel;
  /** Decodes each sample now, so its first `play` sounds without delay. */
  preload(samples: SampleAsset[]): void;
}
