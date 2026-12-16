// A phrase's rhythm in beats of the time signature's beat unit: where each
// note sounds, from its start to its end, a tie lengthening the note before
// it, and a rest giving nothing. It was the timing of the bar group's rhythm
// graph (Demo 5's point 3), drawn under the measure until session 115, when
// the operator had the graph removed everywhere and its drawing went with it.
import { add, duration, type Duration } from "../music/duration";
import { noteDuration, type Phrase } from "../music/phrase";

export interface RhythmGraph {
  /** The phrase's length in beats. */
  beats: number;
  /** The beats in a bar: a note starting on a multiple of it starts on a bar's first beat. */
  beatsPerBar: number;
  /** Where a note sounds, in time order, from `start` to `end` beats; a tie lengthens the note before it. */
  notes: { start: number; end: number }[];
}

/** A duration in whole notes as beats of `beatUnit`. */
const inBeats = (d: Duration, beatUnit: number) => (d.num * beatUnit) / d.den;

/** The phrase's rhythm: each note's span in beats. A rest gives nothing. */
export function rhythmGraph(phrase: Phrase): RhythmGraph {
  const { beats, beatUnit } = phrase.time;
  const notes: RhythmGraph["notes"] = [];
  let elapsed = duration(0, 1);
  let tied = false;
  for (const bar of phrase.bars) {
    for (const note of bar) {
      const start = inBeats(elapsed, beatUnit);
      elapsed = add(elapsed, noteDuration(note));
      const end = inBeats(elapsed, beatUnit);
      const last = notes.at(-1);
      if (note.pitch && tied && last?.end === start) last.end = end;
      else if (note.pitch) notes.push({ start, end });
      tied = note.pitch !== null && note.tie;
    }
  }
  return { beats: phrase.bars.length * beats, beatsPerBar: beats, notes };
}
