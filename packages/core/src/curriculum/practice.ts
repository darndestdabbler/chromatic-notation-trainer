// The practice loop's recipe, curriculum.json's `practice`: a group's bars
// played pass after pass, Listen then Your turn, at full speed, until Next.
import data from "./curriculum.json";

/** What the learner does in a pass: listens to the bars, or plays them in the same time. */
export type Phase = "listen" | "your-turn";

/** One pass of a group: its phase and its instruction in words. */
export interface Pass {
  phase: Phase;
  words: string;
}

interface Recipe {
  /** Each phase's instruction in words. */
  phases: Record<Phase, string>;
  /** The passes, in order. */
  passes: Phase[];
}

const recipe = data.practice as Recipe;

/** Pass `k` (from 0) of a group's loop: the recipe's passes in turn, then round again. */
export function practicePass(k: number): Pass {
  if (!Number.isInteger(k) || k < 0) throw new RangeError(`unsupported pass: ${k}`);
  const phase = recipe.passes[k % recipe.passes.length];
  return { phase, words: recipe.phases[phase] };
}
