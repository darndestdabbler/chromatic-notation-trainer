import { test } from "node:test";
import assert from "node:assert/strict";
import {
  add,
  barLength,
  duration,
  generateExercise,
  midiNumber,
  noteDuration,
  type ExerciseParams,
} from "../../src/index.ts";

const RANGE = { lowest: 48, highest: 72 };
const SEEDS = Array.from({ length: 300 }, (_, i) => i * 7919 + 1);

const params = (notesPerMeasure: number, sequenceType: ExerciseParams["sequenceType"]): ExerciseParams => ({
  notesPerMeasure,
  pitchDomain: "chromatic",
  sequenceType,
  rhythmType: "uniform",
});

const COMBINATIONS = [1, 2, 4, 8].flatMap((n) => [params(n, "one-pitch"), params(n, "chromatic")]);

test("generateExercise gives the same phrase for the same seed", () => {
  for (const p of COMBINATIONS) {
    assert.deepEqual(generateExercise(p, 42, RANGE), generateExercise(p, 42, RANGE));
  }
});

test("generateExercise varies with the seed", () => {
  for (const p of COMBINATIONS) {
    const firstPitches = new Set(SEEDS.map((seed) => midiNumber(generateExercise(p, seed, RANGE).bars[0][0].pitch!)));
    assert.ok(firstPitches.size > 1, `one start pitch for every seed: ${JSON.stringify(p)}`);
  }
});

test("generateExercise names the parameter it does not support", () => {
  const bad: [Partial<ExerciseParams>, RegExp][] = [
    [{ notesPerMeasure: 3 }, /notesPerMeasure/],
    [{ pitchDomain: "major" as "chromatic" }, /pitchDomain/],
    [{ sequenceType: "random" as "chromatic" }, /sequenceType/],
    [{ rhythmType: "mixed" as "uniform" }, /rhythmType/],
  ];
  for (const [change, name] of bad) {
    assert.throws(() => generateExercise({ ...params(4, "chromatic"), ...change }, 1, RANGE), (e: unknown) => {
      assert.ok(e instanceof RangeError);
      assert.match(e.message, name);
      return true;
    });
  }
});

test("generateExercise names a range too narrow for the chromatic sequence", () => {
  assert.throws(() => generateExercise(params(1, "chromatic"), 1, { lowest: 60, highest: 70 }), /range/);
});

test("every exercise over many seeds keeps its parameters' rules", () => {
  for (const p of COMBINATIONS) {
    for (const seed of SEEDS) {
      const phrase = generateExercise(p, seed, RANGE);
      const where = `${JSON.stringify(p)} seed ${seed}`;
      assert.deepEqual(phrase.time, { beats: 4, beatUnit: 4 }, where);
      assert.equal(phrase.bars.length, p.sequenceType === "one-pitch" ? 4 : 12, where);
      const barPitches = phrase.bars.map((bar) => {
        const total = bar.map(noteDuration).reduce(add, duration(0, 1));
        assert.deepEqual(total, barLength(phrase.time), where);
        assert.equal(bar.length, p.notesPerMeasure, where);
        const midis = bar.map((note) => {
          assert.ok(note.pitch, where);
          assert.equal(note.base, p.notesPerMeasure, where);
          assert.equal(note.dots, 0, where);
          assert.equal(note.tie, false, where);
          assert.ok(note.pitch.alter === 0 || note.pitch.alter === 1, `spelled with sharps: ${where}`);
          return midiNumber(note.pitch);
        });
        assert.equal(new Set(midis).size, 1, `one pitch a bar: ${where}`);
        assert.ok(midis[0] >= RANGE.lowest && midis[0] <= RANGE.highest, `in range: ${where}`);
        return midis[0];
      });
      barPitches.forEach((midi, i) => {
        const expected = p.sequenceType === "one-pitch" ? barPitches[0] : barPitches[0] + i;
        assert.equal(midi, expected, `sequence rule, bar ${i}: ${where}`);
      });
    }
  }
});
