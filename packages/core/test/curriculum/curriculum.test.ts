import { test } from "node:test";
import assert from "node:assert/strict";
import { curriculum, generateExercise, midiNumber, roundExercise, roundParams } from "../../src/index.ts";

const RANGE = { lowest: 48, highest: 72 };
const SEEDS = Array.from({ length: 300 }, (_, i) => i * 104729 + 3);
const ROUND_VALUES: [string, number][] = [
  ["whole", 1],
  ["half", 2],
  ["quarter", 4],
  ["eighth", 8],
];

test("the curriculum has series 1 only, its rounds whole, half, quarter and eighth in order", () => {
  assert.deepEqual(
    curriculum.series.map((s) => s.id),
    [1],
  );
  assert.deepEqual(
    curriculum.series[0].rounds.map((r) => r.id),
    ROUND_VALUES.map(([id]) => id),
  );
});

test("roundParams gives each round's preset: its note value, chromatic, the chromatic sequence, uniform", () => {
  for (const [round, notes] of ROUND_VALUES) {
    assert.deepEqual(roundParams(1, round), {
      notesPerMeasure: notes,
      pitchDomain: "chromatic",
      sequenceType: "chromatic",
      rhythmType: "uniform",
    });
  }
});

test("roundParams names an unknown series or round", () => {
  assert.throws(() => roundParams(2, "whole"), (e: unknown) => e instanceof RangeError && /series: 2/.test(e.message));
  assert.throws(() => roundParams(1, "sixteenth"), (e: unknown) => e instanceof RangeError && /sixteenth/.test(e.message));
});

test("roundExercise gives the same exercise as the same parameters given directly", () => {
  for (const [round, notes] of ROUND_VALUES) {
    const direct = generateExercise(
      { notesPerMeasure: notes, pitchDomain: "chromatic", sequenceType: "chromatic", rhythmType: "uniform" },
      7,
      RANGE,
    );
    assert.deepEqual(roundExercise(1, round, 7, RANGE), direct);
  }
});

test("roundExercise gives the same exercise for the same seed", () => {
  for (const [round] of ROUND_VALUES) {
    assert.deepEqual(roundExercise(1, round, 2026, RANGE), roundExercise(1, round, 2026, RANGE));
  }
});

test("every round's exercise over many seeds keeps the round's rules", () => {
  for (const [round, notes] of ROUND_VALUES) {
    for (const seed of SEEDS) {
      const where = `round ${round} seed ${seed}`;
      const phrase = roundExercise(1, round, seed, RANGE);
      const pitches = phrase.bars.map((bar) => {
        assert.equal(bar.length, notes, where);
        assert.ok(bar.every((note) => note.base === notes && note.dots === 0 && !note.tie), where);
        const midis = new Set(bar.map((note) => midiNumber(note.pitch!)));
        assert.equal(midis.size, 1, `one pitch a bar: ${where}`);
        return [...midis][0];
      });
      pitches.forEach((midi, i) => {
        assert.equal(midi, pitches[0] + i, `a semitone up a bar: ${where}`);
        assert.ok(midi >= RANGE.lowest && midi <= RANGE.highest, `in range: ${where}`);
      });
    }
  }
});
