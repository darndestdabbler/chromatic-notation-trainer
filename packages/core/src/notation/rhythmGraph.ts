// A bar group's rhythm graph, which replaces the beat markers (Demo 4's
// point 2): columns symmetric about an axis, in beats of the time
// signature's beat unit. A note starting on a beat has a short attack column,
// the tallest on a bar's first beat and a little lower on another; then the
// sustain height while it sounds; nothing where no note sounds. Every attack
// has a thin start line, so two notes of one pitch read as two and an
// off-beat attack shows inside a sustain; every beat has a tick on the axis.
import { add, duration, type Duration } from "../music/duration";
import { noteDuration, type Phrase } from "../music/phrase";

/** An attack on a bar's first beat, as a fraction of the graph's half-height: the tallest, short of the ticks. */
export const DOWNBEAT_HEIGHT = 0.8;
/** An attack on another beat: a little lower. */
export const BEAT_HEIGHT = 0.65;
/** A note while it sounds. */
export const SUSTAIN_HEIGHT = 0.4;
/** An attack column's width in beats, cut to its note's length when that is shorter. */
export const ATTACK_BEATS = 0.25;

/** How far a start line reaches beyond its column, as a fraction of the half-height. */
const ATTACK_OVERHANG = 0.1;
/** How far a tick reaches either side of the axis: a strong one to the edge. */
const TICK_HEIGHT = 0.9;
const STRONG_TICK_HEIGHT = 1;
/** Line widths in pixels. */
const THIN = 1;
const STRONG = 2;

export interface RhythmGraph {
  /** The phrase's length in beats. */
  beats: number;
  /** In time order, each from `start` to `end` beats, `height` a fraction of the half-height. */
  columns: { start: number; end: number; height: number }[];
  /** The beat each note starts at. */
  attacks: number[];
  /** A tick on every beat, strong on each bar's first. */
  ticks: { beat: number; strong: boolean }[];
}

/** A duration in whole notes as beats of `beatUnit`. */
const inBeats = (d: Duration, beatUnit: number) => (d.num * beatUnit) / d.den;

/** The phrase's rhythm graph. A rest gives nothing; a tie lengthens the note before it. */
export function rhythmGraph(phrase: Phrase): RhythmGraph {
  const { beats, beatUnit } = phrase.time;
  const columns: RhythmGraph["columns"] = [];
  const attacks: number[] = [];
  let elapsed = duration(0, 1);
  let tied = false;
  for (const bar of phrase.bars) {
    for (const note of bar) {
      const length = noteDuration(note);
      const start = inBeats(elapsed, beatUnit);
      const end = inBeats(add(elapsed, length), beatUnit);
      if (note.pitch && tied && columns.length > 0) {
        const last = columns[columns.length - 1];
        if (last.height === SUSTAIN_HEIGHT && last.end === start) last.end = end;
        else columns.push({ start, end, height: SUSTAIN_HEIGHT });
      } else if (note.pitch) {
        attacks.push(start);
        // On a beat exactly when the elapsed time is a whole number of beats.
        if ((elapsed.num * beatUnit) % elapsed.den === 0) {
          const attackEnd = Math.min(start + ATTACK_BEATS, end);
          columns.push({ start, end: attackEnd, height: start % beats === 0 ? DOWNBEAT_HEIGHT : BEAT_HEIGHT });
          if (attackEnd < end) columns.push({ start: attackEnd, end, height: SUSTAIN_HEIGHT });
        } else {
          columns.push({ start, end, height: SUSTAIN_HEIGHT });
        }
      }
      tied = note.pitch !== null && note.tie;
      elapsed = add(elapsed, length);
    }
  }
  const total = phrase.bars.length * beats;
  return {
    beats: total,
    columns,
    attacks,
    ticks: Array.from({ length: total }, (_, beat) => ({ beat, strong: beat % beats === 0 })),
  };
}

const n = (value: number) => String(Math.round(value * 1000) / 1000);

/**
 * The graph as a self-contained SVG `width` by `height` pixels, symmetric
 * about an axis at mid-height, in `colour`, drawn only up to `upTo` beats:
 * columns cut there, the start lines and ticks at or before it.
 */
export function rhythmGraphSvg(graph: RhythmGraph, width: number, height: number, colour: string, upTo = graph.beats): string {
  const half = height / 2;
  const x = (beat: number) => (beat * width) / graph.beats;
  /** A vertical line at a beat, reaching `reach` of the half-height either side of the axis. */
  const vLine = (kind: string, beat: number, reach: number, thickness: number) =>
    `<line class="${kind}" x1="${n(x(beat))}" y1="${n(half - reach * half)}" x2="${n(x(beat))}" y2="${n(half + reach * half)}" ` +
    `stroke="${colour}" stroke-width="${thickness}"/>`;
  const parts: string[] = [];
  if (upTo > 0) {
    parts.push(
      `<line class="axis" x1="0" y1="${n(half)}" x2="${n(x(Math.min(upTo, graph.beats)))}" y2="${n(half)}" ` +
        `stroke="${colour}" stroke-width="${THIN}"/>`,
    );
  }
  for (const c of graph.columns) {
    const end = Math.min(c.end, upTo);
    if (end <= c.start) continue;
    parts.push(
      `<rect class="column" x="${n(x(c.start))}" y="${n(half - c.height * half)}" width="${n(x(end) - x(c.start))}" ` +
        `height="${n(2 * c.height * half)}" fill="${colour}"/>`,
    );
  }
  for (const beat of graph.attacks) {
    if (beat > upTo) continue;
    // The column starting at the attack: its attack column on a beat, else its sustain.
    const column = graph.columns.find((c) => c.start === beat)!;
    parts.push(vLine("attack", beat, column.height + ATTACK_OVERHANG, THIN));
  }
  for (const tick of graph.ticks) {
    if (tick.beat > upTo) continue;
    parts.push(vLine("tick", tick.beat, tick.strong ? STRONG_TICK_HEIGHT : TICK_HEIGHT, tick.strong ? STRONG : THIN));
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(width)} ${n(height)}" width="${n(width)}" height="${n(height)}">` +
    parts.join("") +
    `</svg>`
  );
}
