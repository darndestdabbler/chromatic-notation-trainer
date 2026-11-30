// The learning path: curriculum.json's series, each a preset of the
// generator's parameters.
import data from "./curriculum.json";
import { generateExercise, type ExerciseParams, type PitchRange } from "./generator";
import { scalePhrase } from "./key";
import type { Phrase } from "../music/phrase";

export interface Series {
  id: number;
  name: string;
  params: ExerciseParams;
}

export interface Curriculum {
  series: Series[];
}

/** The curriculum, in order: series 1 to 7 in C major, then 8 to 14 in the chromatic scale. */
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
 * The group after group `group` (from 0) of a series of `count` groups: the
 * next of the series, or from its last the next series' first; undefined
 * after the curriculum's last. A RangeError naming an unknown series.
 */
export function nextGroup(series: number, group: number, count: number): { series: number; group: number } | undefined {
  findSeries(series);
  if (group + 1 < count) return { series, group: group + 1 };
  const following = curriculum.series[curriculum.series.findIndex((s) => s.id === series) + 1];
  return following && { series: following.id, group: 0 };
}

/**
 * The scale card shown before a series: its domain's scale in its key over
 * the range, as `scalePhrase` gives it, before the curriculum's first series
 * and each whose domain or key differs from the series before's (series 1,
 * C major, and 8, chromatic); undefined before the others. A RangeError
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
