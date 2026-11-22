import { test } from "node:test";
import assert from "node:assert/strict";
import {
  curriculum,
  generateExercise,
  midiNumber,
  roundExercise,
  roundParams,
  type Note,
  type Rhythm,
} from "../../src/index.ts";

const RANGE = { lowest: 48, highest: 72 };
const SEEDS = Array.from({ length: 300 }, (_, i) => i * 104729 + 3);
const ROUND_VALUES: [string, number][] = [
  ["whole", 1],
  ["half", 2],
  ["quarter", 4],
  ["eighth", 8],
];
/**
 * The first bar's MIDI pitch of every series 1 round's exercise over C4 to C6,
 * for these seeds, as the generator gave them before the time signature came
 * from the note count (session 18).
 */
const BEFORE: [number, number][] = [
  [1, 68],
  [7, 60],
  [42, 68],
  [2026, 66],
  [123456, 65],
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

test("roundParams gives each round's preset: its note count and rhythm, chromatic, the chromatic sequence, uniform", () => {
  for (const [round, notes] of ROUND_VALUES) {
    assert.deepEqual(roundParams(1, round), {
      notesPerMeasure: notes,
      rhythm: round,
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
      {
        notesPerMeasure: notes,
        rhythm: round as Rhythm,
        pitchDomain: "chromatic",
        sequenceType: "chromatic",
        rhythmType: "uniform",
      },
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

test("the same seed gives series 1's rounds the exercises they gave before", () => {
  const C4_C6 = { lowest: 60, highest: 84 };
  for (const [round, notes] of ROUND_VALUES) {
    for (const [seed, start] of BEFORE) {
      const phrase = roundExercise(1, round, seed, C4_C6);
      assert.deepEqual(phrase.time, { beats: 4, beatUnit: 4 }, `${round} seed ${seed}`);
      assert.equal(phrase.bars.length, 12);
      phrase.bars.forEach((bar: Note[], i) => {
        assert.equal(bar.length, notes);
        for (const note of bar) {
          assert.equal(midiNumber(note.pitch!), start + i, `${round} seed ${seed} bar ${i}`);
          assert.deepEqual([note.base, note.dots, note.tie], [notes, 0, false]);
        }
      });
    }
  }
});
