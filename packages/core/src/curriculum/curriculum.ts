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

/** The curriculum, in order: series 1 only for now. */
export const curriculum = data as Curriculum;

/** A round's preset parameters, throwing a RangeError naming an unknown series or round. */
export function roundParams(series: number, round: string): ExerciseParams {
  const found = curriculum.series.find((s) => s.id === series);
  if (!found) throw new RangeError(`unknown series: ${series}`);
  const preset = found.rounds.find((r) => r.id === round);
  if (!preset) throw new RangeError(`unknown round of series ${series}: ${round}`);
  return preset.params;
}

/** A round's exercise for a seed: its preset given to the generator. */
export function roundExercise(series: number, round: string, seed: number, range: PitchRange): Phrase {
  return generateExercise(roundParams(series, round), seed, range);
}
