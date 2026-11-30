// The learning path: curriculum.json's series, each round a preset of the
// generator's parameters.
import data from "./curriculum.json";
import { generateExercise, type ExerciseParams, type PitchRange } from "./generator";
import type { Phrase } from "../music/phrase";

export interface Round {
  id: string;
  name: string;
  params: ExerciseParams;
}

export interface Series {
  id: number;
  name: string;
  rounds: Round[];
}

export interface Curriculum {
  series: Series[];
}

/** The curriculum, in order: series 1 to 3 for now. */
export const curriculum = data as Curriculum;

/** A round's preset parameters, throwing a RangeError naming an unknown series or round. */
export function roundParams(series: number, round: string): ExerciseParams {
  const preset = findSeries(series).rounds.find((r) => r.id === round);
  if (!preset) throw new RangeError(`unknown round of series ${series}: ${round}`);
  return preset.params;
}

/** A round's exercise for a seed in a major key (C unless given): its preset given to the generator. */
export function roundExercise(series: number, round: string, seed: number, range: PitchRange, key = "C"): Phrase {
  return generateExercise({ ...roundParams(series, round), key }, seed, range);
}

/**
 * The bars the learner practises at once: one bar, or two bars of quarters.
 * A series is one run of them, its rounds' bars in order; an à la carte
 * exercise is one run of its own bars.
 */
export interface BarGroup {
  /** The round the bars are from; "" à la carte. */
  round: string;
  /** The group's one or two bars, in the exercise's time and key. */
  phrase: Phrase;
  /** Its first bar's number in the run, from 1. */
  bar: number;
}

/** An exercise as a run of groups: two bars a group when its notes are quarters (a lone last bar its own), else one. */
export function barGroups(phrase: Phrase, round = ""): BarGroup[] {
  const size = phrase.bars[0]?.[0]?.base === 4 ? 2 : 1;
  const groups: BarGroup[] = [];
  for (let b = 0; b < phrase.bars.length; b += size) {
    groups.push({ round, phrase: { ...phrase, bars: phrase.bars.slice(b, b + size) }, bar: b + 1 });
  }
  return groups;
}

/** A series' run of groups: each round's exercise for the seed in a major key (C unless given), in the rounds' order. */
export function seriesGroups(series: number, seed: number, range: PitchRange, key = "C"): BarGroup[] {
  let bars = 0;
  return findSeries(series).rounds.flatMap((r) => {
    const groups = barGroups(roundExercise(series, r.id, seed, range, key), r.id).map((g) => ({ ...g, bar: g.bar + bars }));
    bars += groups.reduce((sum, g) => sum + g.phrase.bars.length, 0);
    return groups;
  });
}

/** A group's place in its run, in words: "Series 1 · bars 25–26 of 48", or with no series "Bar 3 of 12". */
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

function findSeries(series: number): Series {
  const found = curriculum.series.find((s) => s.id === series);
  if (!found) throw new RangeError(`unknown series: ${series}`);
  return found;
}

/**
 * The round after a round: the next of its series, or from a series' last
 * round the next series' first; undefined after the curriculum's last.
 * A RangeError naming an unknown series or round.
 */
export function nextRound(series: number, round: string): { series: number; round: string } | undefined {
  roundParams(series, round);
  const s = curriculum.series.findIndex((found) => found.id === series);
  const rounds = curriculum.series[s].rounds;
  const next = rounds[rounds.findIndex((r) => r.id === round) + 1];
  if (next) return { series, round: next.id };
  const following = curriculum.series[s + 1];
  return following && { series: following.id, round: following.rounds[0].id };
}
