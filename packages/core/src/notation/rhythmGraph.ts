// A bar group's rhythm graph (Demo 5's point 3), drawn after the operator's
// reference, docs/planning/rhythm-cursor-v4-waveform.html, in beats of the
// time signature's beat unit. A faint grid: a baseline, a tall tick on every
// beat and a short one on every half beat. Where a note sounds, a waveform of
// thin bars at a fixed pitch, their heights from an envelope that peaks at the
// note's start (a bar's first beat a little the tallest) and tapers back to
// the sustain level, with a smaller, faster bump on each beat the note is held
// through, under a jitter that is the same on every drawing. Where no note
// sounds, the grid alone. Under it, in a row of its own, each beat's number in its bar. At a
// playhead: the three bars under it lit while a note sounds, a hollow ball on
// the baseline while none does, a flash behind each note's start that comes on
// as the playhead reaches it and fades, and the number of its beat dark. Before
// the graph's start (the count-in), the ball waits at the start. Given the
// onsets of a song's other part, the app's, a small tick at the top of the
// waveform's area at each, so an entry after a long note or a rest is seen
// coming; the same at every playhead.
import { add, duration, type Duration } from "../music/duration";
import { noteDuration, type Phrase } from "../music/phrase";

/** A bar's height while a note is held, as a fraction of the graph's half-height. */
export const SUSTAIN_HEIGHT = 0.15;
/** The envelope's peak at a note's start on a bar's first beat: the tallest. */
export const DOWNBEAT_PEAK = 0.85;
/** The envelope's peak at a note's start anywhere else: a little lower. */
export const START_PEAK = 0.65;
/** The bump on each beat a note is held through: smaller, and gone faster. */
export const HELD_PEAK = 0.35;
/**
 * The bars' pitch aimed at, in pixels: a whole number of bars to a beat, so a
 * bar sits on each beat.
 */
export const BAR_PITCH = 4;

/** The colours, for a light background: the grid and the bars, the lit bars and the ball, the flash. */
export const GRAPH_GREY = "#b4b2a9";
export const GRAPH_LIT = "#0a84ff";
export const GRAPH_FLASH = "#4cc764";
/** The app's part's onsets' ticks. */
export const GRAPH_CUE = "#e07b39";
/** The beat numbers' colours, after the operator's count-in mockup: the playhead's beat dark, the others light. */
const NUMBER_DARK = "#1d1f22";
const NUMBER_LIGHT = "#6b6a65";
const SURFACE = "#ffffff";

/** The beat numbers' row under the waveform, as a multiple of their size: a little taller than they are. */
export const NUMBER_ROW = 1.25;

/** The envelope's decays, in beats: a start's taper, a held beat's bump, and the bump's rise before its beat. */
const START_TAU = 0.2;
const HELD_TAU = 0.11;
const RISE_SIGMA = 0.05;
/** The jitter, ± a fraction of the sustain part and, kept small so the beats stay legible, of the peak part. */
const JITTER_SUSTAIN = 0.32;
const JITTER_PEAK = 0.07;
/** A bar's width, as a fraction of the pitch. */
const BAR_WIDTH = 0.6;
/** The ticks' reach either side of the baseline, as fractions of the half-height. */
const BEAT_TICK = 0.9;
const HALF_TICK = 0.25;
/** The flash: from this far before a start, in beats, this wide, this tall, fading from the start, at most this opaque. */
const FLASH_LEFT = 0.1;
const FLASH_WIDTH = 0.34;
const FLASH_HEIGHT = 0.95;
const FLASH_TAU = 0.3;
const FLASH_OPACITY = 0.5;
/** A flash fainter than this fraction of its peak is not drawn. */
const FLASH_GONE = 0.05;
/** The ball's radius and stroke, as fractions of the half-height. */
const BALL_RADIUS = 0.3;
const BALL_STROKE = 0.1;
/** A cue tick's length down from the waveform's top and its stroke, as fractions of the half-height. */
const CUE_LENGTH = 0.22;
const CUE_STROKE = 0.08;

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

/** The phrase's rhythm graph. A rest gives nothing. */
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

/** A value in [-1, 1] for bar `j`, the same on every call: the bars look the same on every pass. */
function noise(j: number): number {
  const v = Math.sin((j + 11) * 12.9898) * 43758.5453;
  return (v - Math.floor(v)) * 2 - 1;
}

/** A bar's height at `beat`, inside `note`, as a fraction of the half-height. */
function barHeight(graph: RhythmGraph, note: { start: number; end: number }, beat: number, j: number): number {
  const peak = note.start % graph.beatsPerBar === 0 ? DOWNBEAT_PEAK : START_PEAK;
  // The start's peak, abrupt and tapering; then each held beat's bump, rising just before it.
  let rise = (peak - SUSTAIN_HEIGHT) * Math.exp(-(beat - note.start) / START_TAU);
  for (let held = Math.floor(note.start) + 1; held < note.end; held++) {
    const d = beat - held;
    const shape = d < 0 ? Math.exp(-((d / RISE_SIGMA) ** 2)) : Math.exp(-d / HELD_TAU);
    rise = Math.max(rise, (HELD_PEAK - SUSTAIN_HEIGHT) * shape);
  }
  const jitter = noise(j);
  return SUSTAIN_HEIGHT * (1 + JITTER_SUSTAIN * jitter) + rise * (1 + JITTER_PEAK * jitter);
}

/** A tolerance for a beat that is a whole number of bars in exact arithmetic but not in floating point. */
const EPSILON = 1e-9;

/** The first and last of a note's bars, `barsPerBeat` to a beat: every one at a beat inside the note. */
function barsOf(note: { start: number; end: number }, barsPerBeat: number): [number, number] {
  return [Math.ceil(note.start * barsPerBeat - EPSILON), Math.ceil(note.end * barsPerBeat - EPSILON) - 1];
}

const n =(value: number) => String(Math.round(value * 1000) / 1000);

/**
 * A beat's x, in a line through `places` in time order, with beat 0 at x 0 and
 * the last beat at `width` where no place is there: between two places, in
 * proportion; before the first or past the last, along the nearest stretch.
 */
function placed(places: { beat: number; x: number }[], beats: number, width: number): (beat: number) => number {
  const points = [...places];
  if (!points.some((p) => p.beat === 0)) points.unshift({ beat: 0, x: 0 });
  if (!points.some((p) => p.beat === beats)) points.push({ beat: beats, x: width });
  return (beat) => {
    let i = 1;
    while (i < points.length - 1 && points[i].beat < beat) i++;
    const [a, b] = [points[i - 1], points[i]];
    return a.x + ((beat - a.beat) * (b.x - a.x)) / (b.beat - a.beat);
  };
}

/**
 * The graph as a self-contained SVG `width` by `height` pixels: the beat
 * numbers `numberSize` pixels high in a row of their own along the bottom,
 * NUMBER_ROW times their size, and the waveform in the height above it, its
 * baseline at that part's mid-height. At `playhead` beats or, with none, with no
 * cursor, no flash and no number dark; a negative playhead is the count-in
 * before the graph's start. Back to front: the grid, a white knockout behind
 * the bars so the grid does not show between them, the flashes, the bars, the
 * ball, the numbers. Given `places`, the x in pixels of the onsets of a
 * scene's notes and rests (a PhraseLine's onsets, scaled), each beat is drawn
 * between the places about it, so the graph stays under the heads where a
 * short note has widened its place; given none, the beats are even. Given
 * `cues`, the beats of the app's part's onsets, a short tick at the top of the
 * waveform's area at each, over the grid and under the bars.
 */
export function rhythmGraphSvg(
  graph: RhythmGraph,
  width: number,
  height: number,
  numberSize: number,
  playhead: number | null = null,
  places?: { beat: number; x: number }[],
  cues?: number[],
): string {
  const row = NUMBER_ROW * numberSize;
  const half = (height - row) / 2;
  const beatWidth = width / graph.beats;
  const x = places ? placed(places, graph.beats, width) : (beat: number) => beat * beatWidth;
  const barsPerBeat = Math.max(1, Math.round(beatWidth / BAR_PITCH));
  const barWidth = (BAR_WIDTH * beatWidth) / barsPerBeat;
  const sounding =
    playhead === null ? undefined : graph.notes.find((note) => playhead >= note.start && playhead < note.end);
  // The bar nearest the playhead, kept one bar inside the sounding note's ends, so three are lit there too.
  let centre = 0;
  if (sounding) {
    const [first, last] = barsOf(sounding, barsPerBeat);
    centre = Math.max(first + 1, Math.min(last - 1, Math.round(playhead! * barsPerBeat)));
  }

  const parts: string[] = [
    `<line class="baseline" x1="0" y1="${n(half)}" x2="${n(width)}" y2="${n(half)}" stroke="${GRAPH_GREY}" stroke-width="1" opacity="0.45"/>`,
  ];
  for (let h = 0; h <= 2 * graph.beats; h++) {
    const onBeat = h % 2 === 0;
    const reach = (onBeat ? BEAT_TICK : HALF_TICK) * half;
    parts.push(
      `<line class="${onBeat ? "tick" : "half-tick"}" x1="${n(x(h / 2))}" y1="${n(half - reach)}" x2="${n(x(h / 2))}" ` +
        `y2="${n(half + reach)}" stroke="${GRAPH_GREY}" stroke-width="1" opacity="${onBeat ? 0.5 : 0.4}"/>`,
    );
  }

  const knockout: string[] = [];
  const bars: string[] = [];
  for (const note of graph.notes) {
    const [first, last] = barsOf(note, barsPerBeat);
    for (let j = first; j <= last; j++) {
      const beat = j / barsPerBeat;
      const reach = barHeight(graph, note, beat, j) * half;
      const left = x(beat) - barWidth / 2;
      knockout.push(`M${n(left - 1)} ${n(half - reach - 1)}h${n(barWidth + 2)}v${n(2 * reach + 2)}h${n(-barWidth - 2)}z`);
      const lit = note === sounding && Math.abs(j - centre) <= 1;
      bars.push(
        `<rect class="${lit ? "lit" : "bar"}" x="${n(left)}" y="${n(half - reach)}" width="${n(barWidth)}" ` +
          `height="${n(2 * reach)}" rx="${n(barWidth / 2)}" fill="${lit ? GRAPH_LIT : GRAPH_GREY}"/>`,
      );
    }
  }
  if (knockout.length > 0) parts.push(`<path class="knockout" d="${knockout.join("")}" fill="${SURFACE}"/>`);

  // The app's onsets: a short tick down from the waveform's top at each.
  for (const cue of cues ?? []) {
    parts.push(
      `<line class="cue" x1="${n(x(cue))}" y1="0" x2="${n(x(cue))}" y2="${n(CUE_LENGTH * half)}" ` +
        `stroke="${GRAPH_CUE}" stroke-width="${n(CUE_STROKE * half)}" stroke-linecap="round"/>`,
    );
  }

  // A flash at each note's start: none before the playhead reaches it, on as it does, fading after.
  if (playhead !== null && playhead < graph.beats) {
    for (const { start } of graph.notes) {
      const d = playhead - start;
      const v = d < 0 ? 0 : Math.exp(-d / FLASH_TAU);
      if (v < FLASH_GONE) continue;
      const flashWidth = FLASH_WIDTH * beatWidth;
      parts.push(
        `<rect class="flash" x="${n(x(start - FLASH_LEFT))}" y="${n(half - FLASH_HEIGHT * half)}" width="${n(flashWidth)}" ` +
          `height="${n(2 * FLASH_HEIGHT * half)}" rx="${n(flashWidth / 2)}" fill="${GRAPH_FLASH}" opacity="${n(FLASH_OPACITY * v)}"/>`,
      );
    }
  }
  parts.push(...bars);

  // The ball over unsounded time, until the graph's end, waiting at the start through the count-in.
  if (playhead !== null && sounding === undefined && playhead < graph.beats) {
    parts.push(
      `<circle class="ball" cx="${n(x(Math.max(0, playhead)))}" cy="${n(half)}" r="${n(BALL_RADIUS * half)}" ` +
        `fill="${SURFACE}" stroke="${GRAPH_LIT}" stroke-width="${n(BALL_STROKE * half)}"/>`,
    );
  }

  // Each beat's number in its bar, just after its tick: the one the playhead is in dark.
  const now = playhead !== null && playhead >= 0 && playhead < graph.beats ? Math.floor(playhead) : -1;
  for (let beat = 0; beat < graph.beats; beat++) {
    const dark = beat === now;
    parts.push(
      `<text class="${dark ? "number-now" : "number"}" x="${n(x(beat) + numberSize / 6)}" y="${n(height - (row - numberSize) / 2)}" ` +
        `font-family="sans-serif" font-size="${n(numberSize)}" font-weight="${dark ? 700 : 500}" ` +
        `fill="${dark ? NUMBER_DARK : NUMBER_LIGHT}">${(beat % graph.beatsPerBar) + 1}</text>`,
    );
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(width)} ${n(height)}" width="${n(width)}" height="${n(height)}">` +
    parts.join("") +
    `</svg>`
  );
}
