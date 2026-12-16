import type { Notation } from "../pack/notation";
import type { Phrase } from "../music/phrase";
import { phraseScene } from "./scene";
import type { PhraseLine } from "./scene";
import { phraseSceneToSvg } from "./svg";

export interface Tape {
  /** The phrase on one line, the pack's clef and key signature before it where the pack enables them. */
  line: PhraseLine;
  /** The line drawn once, with no lit band: the same whatever beat is sounding. */
  svg: string;
  /** The phrase's length in beats of its time signature. */
  beats: number;
  /** The line's x at `beat`: each onset's x at its beat, in proportion between them, held at the ends. */
  x: (beat: number) => number;
}

/**
 * A phrase laid out on one line to be moved past a playhead: the line, its
 * drawing, and its x at any beat. Between two onsets the x moves in
 * proportion; after the last it moves on to the last bar line at the
 * phrase's end, so it never falls as the beat rises.
 */
export function tape(notation: Notation, phrase: Phrase, spacing = 1): Tape {
  const [line] = phraseScene(notation, phrase, Infinity, spacing, { signature: true }).lines;
  const beats = phrase.bars.length * phrase.time.beats;
  const points = [...line.onsets.map(({ beat, x }) => ({ beat, x })), { beat: beats, x: line.barLines.at(-1)! }];
  const x = (beat: number) => {
    if (beat <= points[0].beat) return points[0].x;
    const i = points.findIndex((p) => p.beat >= beat);
    if (i === -1) return points.at(-1)!.x;
    const [a, b] = [points[i - 1], points[i]];
    return a.x + ((beat - a.beat) * (b.x - a.x)) / (b.beat - a.beat);
  };
  return { line, svg: phraseSceneToSvg({ lines: [line] }, notation), beats, x };
}
