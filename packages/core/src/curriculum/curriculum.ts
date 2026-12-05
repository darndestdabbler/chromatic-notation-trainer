// The learning path: curriculum.json's series, each a preset of the
// generator's parameters.
import data from "./curriculum.json";
import { generateExercise, type ExerciseParams, type PitchRange } from "./generator";
import { scalePhrase } from "./key";
import { song as findSong, songIn, songs, type Part } from "./songs";
import type { Instrument } from "../instruments/instrument";
import type { Phrase } from "../music/phrase";

export interface Series {
  id: number;
  name: string;
  params: ExerciseParams;
}

export interface Curriculum {
  series: Series[];
}

/**
 * The curriculum, in order: series 1 to 7 in C major, then 8 to 14 in the
 * chromatic scale, then 15 to 19 in C major, a new rhythm each.
 */
export const curriculum = data as Curriculum;

/**
 * The bars the learner practises at once: one bar, or the whole scale's two.
 * A series is one run of them, its exercise's bars in order; an à la carte
 * exercise is one run of its own bars.
 */
export interface BarGroup {
  /** The group's bars, in the exercise's time and key. */
  phrase: Phrase;
  /** Its first bar's number in the run, from 1. */
  bar: number;
}

/** An exercise as a run of groups of `size` bars (one unless given), a short last group its own. */
export function barGroups(phrase: Phrase, size = 1): BarGroup[] {
  const groups: BarGroup[] = [];
  for (let b = 0; b < phrase.bars.length; b += size) {
    groups.push({ phrase: { ...phrase, bars: phrase.bars.slice(b, b + size) }, bar: b + 1 });
  }
  return groups;
}

/** A series' run of groups: its exercise for the seed, a bar a group, the whole scale's two. */
export function seriesGroups(series: number, seed: number, range: PitchRange): BarGroup[] {
  const { params } = findSeries(series);
  return barGroups(generateExercise(params, seed, range), params.sequenceType === "whole-scale" ? 2 : 1);
}

/** A group of a song: the student's part's bars, with the melody's same bars alongside. */
export interface SongGroup extends BarGroup {
  melody: Phrase;
}

/** A song in one of the instrument's keys, as `songIn` gives it, as a run of two-bar groups of the part with the melody's. */
export function songGroups(id: string, key: string, part: Part, instrument: Instrument): SongGroup[] {
  const moved = songIn(id, key, part, instrument);
  const melodies = barGroups(moved.melody, 2);
  return barGroups(moved.part, 2).map((group, i) => ({ ...group, melody: melodies[i].phrase }));
}

/** A group's place in its run, in words: "Series 1 · bar 3 of 8", "Series 7 · bars 1–2 of 2", or with no series "Bar 3 of 12". */
export function groupInWords(groups: BarGroup[], index: number, series?: number): string {
  const group = groups[index];
  const total = groups.reduce((sum, g) => sum + g.phrase.bars.length, 0);
  const last = group.bar + group.phrase.bars.length - 1;
  const bars = last === group.bar ? `bar ${group.bar}` : `bars ${group.bar}–${last}`;
  const place = `${bars} of ${total}`;
  return series === undefined ? place[0].toUpperCase() + place.slice(1) : `Series ${series} · ${place}`;
}

/**
 * The group after group `group` (from 0) of a run of `count` groups: of
 * series `series`, or with `song` of that song, which follows the series.
 * The next of the run; from a series' last, the first of the song that
 * follows it if one does; else, and from a song's last, the next series'
 * first; undefined after the curriculum's last. A RangeError naming an
 * unknown series or song.
 */
export function nextGroup(
  series: number,
  group: number,
  count: number,
  song?: string,
): { series: number; group: number; song?: string } | undefined {
  findSeries(series);
  if (song !== undefined) findSong(song);
  if (group + 1 < count) return song === undefined ? { series, group: group + 1 } : { series, group: group + 1, song };
  const following = song === undefined && songs.find((s) => s.after === series);
  if (following) return { series, group: 0, song: following.id };
  const next = curriculum.series[curriculum.series.findIndex((s) => s.id === series) + 1];
  return next && { series: next.id, group: 0 };
}

/** A place of the training program: a series, or with `song` the song that follows it, by name. */
export interface Place {
  series: number;
  song?: string;
  name: string;
}

/** The training program's places in the order `nextGroup` walks them: each series, and each song after the series it follows. */
export function programPlaces(): Place[] {
  return curriculum.series.flatMap(({ id, name }) => [
    { series: id, name },
    ...songs.filter((s) => s.after === id).map((s) => ({ series: id, song: s.id, name: s.title })),
  ]);
}

/**
 * The scale card shown before a series: its domain's scale in its key over
 * the range, as `scalePhrase` gives it, before the curriculum's first series
 * and each whose domain or key differs from the series before's (series 1
 * and 15, C major, and 8, chromatic); undefined before the others. A RangeError
 * naming an unknown series.
 */
export function cardBefore(series: number, range: PitchRange): Phrase | undefined {
  const { params } = findSeries(series);
  const before = curriculum.series[curriculum.series.findIndex((s) => s.id === series) - 1]?.params;
  const key = params.key ?? "C";
  if (before && before.pitchDomain === params.pitchDomain && (before.key ?? "C") === key) return undefined;
  return scalePhrase(params.pitchDomain, key, range);
}

function findSeries(series: number): Series {
  const found = curriculum.series.find((s) => s.id === series);
  if (!found) throw new RangeError(`unknown series: ${series}`);
  return found;
}
