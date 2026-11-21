/** A bundled audio sample: what `require` of an audio asset gives. */
export type SampleAsset = number;

/**
 * The app's one seam to an audio library. A rate above 1 plays the sample
 * faster and higher, below 1 slower and lower: 2^(n/12) shifts it n
 * semitones.
 */
export interface AudioPort {
  play(sample: SampleAsset, rate: number): void;
  /** Gets each sample ready now, so its first `play` sounds without delay. */
  preload(samples: SampleAsset[]): void;
}
