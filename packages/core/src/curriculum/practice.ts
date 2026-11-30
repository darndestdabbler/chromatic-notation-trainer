// The practice loop's recipe, curriculum.json's `practice`: a group's bars
// played pass after pass, each pass a phase at a speed, until Next.
import data from "./curriculum.json";
import type { BarGroup } from "./curriculum";
import type { Rhythm } from "./generator";
import type { Instrument } from "../instruments/instrument";

/** What the learner does in a pass: listens to the beats or the notes, or tries the fingering or the playing. */
export type Phase = "listen-beats" | "listen-notes" | "try-fingering" | "try-playing";

/** One pass of a group: its phase, its speed (1 is full speed) and its instruction in words. */
export interface Pass {
  phase: Phase;
  speed: number;
  words: string;
}

interface Recipe {
  /** Each phase's instruction in words. */
  phases: Record<Phase, string>;
  /** The passes at one speed, in order. */
  passes: Phase[];
  /** The speeds the passes are played at, in turn. */
  speeds: number[];
  /** The rhythms whose passes are played at full speed only. */
  fullSpeedOnly: Rhythm[];
}

const recipe = data.practice as Recipe;

const RHYTHMS: Record<number, Rhythm> = { 1: "whole", 2: "half", 4: "quarter", 8: "eighth" };

/**
 * Pass `k` (from 0) of a group's loop on an instrument: the recipe's passes
 * at each of its speeds in turn, or at full speed only for a rhythm the
 * recipe names, then round again. A fingering pass is a playing pass where
 * the instrument's fingering is its playing.
 */
export function practicePass(group: BarGroup, k: number, instrument: Instrument): Pass {
  if (!Number.isInteger(k) || k < 0) throw new RangeError(`unsupported pass: ${k}`);
  const rhythm = RHYTHMS[group.phrase.bars[0][0].base];
  const speeds = recipe.fullSpeedOnly.includes(rhythm) ? [1] : recipe.speeds;
  const i = k % (recipe.passes.length * speeds.length);
  const drawn = recipe.passes[i % recipe.passes.length];
  const phase = drawn === "try-fingering" && instrument.fingeringIsPlaying ? "try-playing" : drawn;
  return { phase, speed: speeds[Math.floor(i / recipe.passes.length)], words: recipe.phases[phase] };
}
