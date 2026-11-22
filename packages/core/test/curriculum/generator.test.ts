import { test } from "node:test";
import assert from "node:assert/strict";
import {
  add,
  barLength,
  barTime,
  duration,
  generateExercise,
  midiNumber,
  noteDuration,
  paramsInWords,
  type ExerciseParams,
  type Rhythm,
} from "../../src/index.ts";

const RANGE = { lowest: 48, highest: 72 };
const SEEDS = Array.from({ length: 300 }, (_, i) => i * 7919 + 1);

const BASES: Record<Rhythm, number> = { whole: 1, half: 2, quarter: 4, eighth: 8 };
const RHYTHMS = Object.keys(BASES) as Rhythm[];

const params = (
  notesPerMeasure: number,
  sequenceType: ExerciseParams["sequenceType"],
  rhythm: Rhythm = "quarter",
): ExerciseParams => ({
  notesPerMeasure,
  rhythm,
  pitchDomain: "chromatic",
  sequenceType,
  rhythmType: "uniform",
});

const COMBINATIONS = [1, 2, 3, 4, 5, 6, 7, 8].flatMap((n) =>
  RHYTHMS.flatMap((rhythm) => [params(n, "one-pitch", rhythm), params(n, "chromatic", rhythm)]),
);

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
    [{ notesPerMeasure: 0 }, /notesPerMeasure/],
    [{ notesPerMeasure: 9 }, /notesPerMeasure/],
    [{ rhythm: "sixteenth" as Rhythm }, /rhythm/],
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
    for (const seed of SEEDS.slice(0, 40)) {
      const phrase = generateExercise(p, seed, RANGE);
      const where = `${JSON.stringify(p)} seed ${seed}`;
      assert.deepEqual(phrase.time, barTime(p.notesPerMeasure, BASES[p.rhythm]), where);
      assert.equal(phrase.bars.length, p.sequenceType === "one-pitch" ? 4 : 12, where);
      const barPitches = phrase.bars.map((bar) => {
        const total = bar.map(noteDuration).reduce(add, duration(0, 1));
        assert.deepEqual(total, barLength(phrase.time), where);
        assert.equal(bar.length, p.notesPerMeasure, where);
        const midis = bar.map((note) => {
          assert.ok(note.pitch, where);
          assert.equal(note.base, BASES[p.rhythm], where);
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

test("each count 1 to 8 with each rhythm gives bars that add up to the time signature derived", () => {
  for (const p of COMBINATIONS) {
    const phrase = generateExercise(p, 11, RANGE);
    assert.deepEqual(phrase.time, barTime(p.notesPerMeasure, BASES[p.rhythm]), JSON.stringify(p));
    for (const bar of phrase.bars) {
      assert.deepEqual(bar.map(noteDuration).reduce(add, duration(0, 1)), barLength(phrase.time), JSON.stringify(p));
    }
  }
  assert.deepEqual(generateExercise(params(4, "chromatic", "eighth"), 1, RANGE).time, { beats: 2, beatUnit: 4 });
  assert.deepEqual(generateExercise(params(3, "chromatic", "quarter"), 1, RANGE).time, { beats: 3, beatUnit: 4 });
});

test("paramsInWords names the sequence, then the count and the rhythm", () => {
  assert.equal(paramsInWords(params(4, "chromatic", "eighth")), "chromatic sequence · 4 beamed eighths");
  assert.equal(paramsInWords(params(1, "chromatic", "eighth")), "chromatic sequence · 1 eighth note");
  assert.equal(paramsInWords(params(1, "one-pitch", "whole")), "one pitch · 1 whole note");
  assert.equal(paramsInWords(params(3, "one-pitch", "half")), "one pitch · 3 half notes");
  assert.equal(paramsInWords(params(4, "chromatic", "quarter")), "chromatic sequence · 4 quarter notes");
  assert.equal(paramsInWords(params(2, "chromatic", "whole")), "chromatic sequence · 2 whole notes");
  assert.equal(paramsInWords(params(1, "one-pitch", "quarter")), "one pitch · 1 quarter note");
  assert.equal(paramsInWords(params(1, "one-pitch", "half")), "one pitch · 1 half note");
});
