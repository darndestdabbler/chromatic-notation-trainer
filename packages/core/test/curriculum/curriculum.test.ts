import { test } from "node:test";
import assert from "node:assert/strict";
import {
  barGroups,
  curriculum,
  generateExercise,
  groupInWords,
  majorKey,
  mandolin,
  midiNumber,
  nextGroup,
  nextRound,
  parsePhrase,
  piano,
  roundExercise,
  roundParams,
  scalePitches,
  seriesGroups,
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

test("the curriculum has series 1 to 3 in order, series 1's rounds whole, half, quarter and eighth in order", () => {
  assert.deepEqual(
    curriculum.series.map((s) => [s.id, s.name]),
    [
      [1, "One pitch"],
      [2, "Two pitches, fixed"],
      [3, "Two pitches, varying"],
    ],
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
  assert.throws(() => roundParams(4, "half"), (e: unknown) => e instanceof RangeError && /series: 4/.test(e.message));
  assert.throws(() => roundParams(2, "whole"), (e: unknown) => e instanceof RangeError && /series 2: whole/.test(e.message));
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

const SERIES_2_3_ROUNDS: [string, number][] = [
  ["half", 2],
  ["quarter", 4],
  ["eighth", 8],
];

test("series 2 and 3 have the rounds half, quarter and eighth, in the key's scale, two pitches fixed and varying", () => {
  for (const [series, sequenceType] of [
    [2, "two-fixed"],
    [3, "two-varying"],
  ] as const) {
    assert.deepEqual(
      curriculum.series[series - 1].rounds.map((r) => [r.id, r.name]),
      [
        ["half", "Half notes"],
        ["quarter", "Quarter notes"],
        ["eighth", "Eighth notes"],
      ],
    );
    for (const [round, notes] of SERIES_2_3_ROUNDS) {
      assert.deepEqual(roundParams(series, round), {
        notesPerMeasure: notes,
        rhythm: round,
        pitchDomain: "scale",
        sequenceType,
        rhythmType: "uniform",
      });
    }
  }
});

test("roundExercise plays a round in the key given, as the generator does with that key", () => {
  const range = mandolin.start;
  for (const series of [1, 2, 3]) {
    const round = curriculum.series[series - 1].rounds[1].id;
    const inG = roundExercise(series, round, 7, series === 1 ? RANGE : range, "G");
    assert.deepEqual(inG, generateExercise({ ...roundParams(series, round), key: "G" }, 7, series === 1 ? RANGE : range));
    assert.deepEqual(inG.key, majorKey("G"));
  }
  assert.deepEqual(roundExercise(2, "half", 7, range), roundExercise(2, "half", 7, range, "C"));
});

test("the same seed and key give series 2 and 3 the same exercise", () => {
  for (const series of [2, 3]) {
    for (const [round] of SERIES_2_3_ROUNDS) {
      assert.deepEqual(roundExercise(series, round, 2026, piano.start, "F"), roundExercise(series, round, 2026, piano.start, "F"));
    }
  }
});

test("every series 2-3 exercise over many seeds, in each beginner key of the piano and the mandolin, keeps its round's rules inside the key's scale and the starting range", () => {
  for (const instrument of [piano, mandolin]) {
    const range = instrument.start;
    for (const key of instrument.keys) {
      const scale = scalePitches(key, range).map((p) => JSON.stringify(p));
      const tonicClass = midiNumber({ ...majorKey(key).tonic, octave: 0 }) % 12;
      for (const series of [2, 3]) {
        for (const [round, notes] of SERIES_2_3_ROUNDS) {
          const pairs = new Set<string>();
          for (const seed of SEEDS.slice(0, 100)) {
            const where = `${instrument.id} ${key} series ${series} ${round} seed ${seed}`;
            const phrase = roundExercise(series, round, seed, range, key);
            assert.deepEqual(phrase.key, majorKey(key), where);
            assert.equal(phrase.bars.length, 4, where);
            const heard = new Set<number>();
            for (const bar of phrase.bars) {
              assert.equal(bar.length, notes, where);
              for (const note of bar) {
                assert.deepEqual([note.base, note.dots, note.tie], [notes, 0, false], where);
                assert.ok(scale.includes(JSON.stringify(note.pitch)), `in the key's scale and the starting range: ${where}`);
                heard.add(midiNumber(note.pitch!));
              }
            }
            assert.equal(heard.size, 2, `two pitches: ${where}`);
            const [low, high] = [...heard].sort((a, b) => a - b);
            pairs.add(`${low} ${high}`);
            if (series === 2) {
              // The tonic and its fifth: the fifth above the tonic, or below it.
              const fifthAbove = low % 12 === tonicClass && high - low === 7;
              const fifthBelow = high % 12 === tonicClass && high - low === 5;
              assert.ok(fifthAbove || fifthBelow, `the tonic and its fifth: ${where}`);
            }
          }
          if (series === 2) assert.equal(pairs.size, 1, `fixed: ${instrument.id} ${key} ${round}`);
          else assert.ok(pairs.size > 1, `varying: ${instrument.id} ${key} ${round}`);
        }
      }
    }
  }
});

test("nextRound goes through each series' rounds, on from its last to the next series' first, and ends after series 3", () => {
  const order: string[] = [];
  let at: { series: number; round: string } | undefined = { series: 1, round: "whole" };
  while (at) {
    order.push(`${at.series} ${at.round}`);
    at = nextRound(at.series, at.round);
  }
  assert.deepEqual(order, [
    "1 whole",
    "1 half",
    "1 quarter",
    "1 eighth",
    "2 half",
    "2 quarter",
    "2 eighth",
    "3 half",
    "3 quarter",
    "3 eighth",
  ]);
});

test("nextRound names an unknown series or round", () => {
  assert.throws(() => nextRound(4, "half"), /series: 4/);
  assert.throws(() => nextRound(2, "whole"), /series 2: whole/);
});

const C4_C6 = { lowest: 60, highest: 84 };

test("series 1 is one run of 42 groups over 48 bars: 12 whole, 12 half, 6 of two quarter bars, 12 eighth", () => {
  const groups = seriesGroups(1, 7, C4_C6);
  assert.equal(groups.length, 42);
  assert.deepEqual(
    groups.map((g) => [g.round, g.bar, g.phrase.bars.length]),
    [
      ...Array.from({ length: 12 }, (_, i) => ["whole", 1 + i, 1]),
      ...Array.from({ length: 12 }, (_, i) => ["half", 13 + i, 1]),
      ...Array.from({ length: 6 }, (_, i) => ["quarter", 25 + 2 * i, 2]),
      ...Array.from({ length: 12 }, (_, i) => ["eighth", 37 + i, 1]),
    ],
  );
});

test("series 1's groups name their place in words", () => {
  const groups = seriesGroups(1, 7, C4_C6);
  assert.equal(groupInWords(groups, 0, 1), "Series 1 · bar 1 of 48");
  assert.equal(groupInWords(groups, 12, 1), "Series 1 · bar 13 of 48");
  assert.equal(groupInWords(groups, 24, 1), "Series 1 · bars 25–26 of 48");
  assert.equal(groupInWords(groups, 29, 1), "Series 1 · bars 35–36 of 48");
  assert.equal(groupInWords(groups, 41, 1), "Series 1 · bar 48 of 48");
});

test("a series' run is its rounds' exercises' bars in order for the same seed, each group in its round's time and key", () => {
  for (const [series, range, key] of [
    [1, C4_C6, "C"],
    [2, piano.start, "G"],
    [3, mandolin.start, "D"],
  ] as const) {
    for (const seed of [1, 2026]) {
      const groups = seriesGroups(series, seed, range, key);
      const exercises = curriculum.series[series - 1].rounds.map((r) => roundExercise(series, r.id, seed, range, key));
      assert.deepEqual(
        groups.flatMap((g) => g.phrase.bars),
        exercises.flatMap((e) => e.bars),
      );
      for (const g of groups) {
        const exercise = roundExercise(series, g.round, seed, range, key);
        assert.deepEqual([g.phrase.time, g.phrase.key], [exercise.time, exercise.key]);
      }
    }
  }
});

test("quarters are two bars a group in every series; other rhythms one", () => {
  for (const series of [1, 2, 3]) {
    for (const g of seriesGroups(series, 42, series === 1 ? C4_C6 : piano.start)) {
      assert.equal(g.phrase.bars.length, g.round === "quarter" ? 2 : 1, `series ${series} ${g.round} bar ${g.bar}`);
    }
  }
});

test("an à la carte exercise is one run of groups, named with no series", () => {
  const scale = generateExercise(
    { notesPerMeasure: 4, rhythm: "quarter", pitchDomain: "scale", sequenceType: "scale", rhythmType: "uniform", key: "G" },
    3,
    C4_C6,
  );
  const groups = barGroups(scale);
  assert.deepEqual(
    groups.map((g) => [g.round, g.bar, g.phrase.bars]),
    [0, 2, 4, 6].map((b) => ["", b + 1, scale.bars.slice(b, b + 2)]),
  );
  assert.equal(groupInWords(groups, 1), "Bars 3–4 of 8");

  const halves = barGroups(roundExercise(1, "half", 3, C4_C6));
  assert.equal(halves.length, 12);
  assert.equal(groupInWords(halves, 2), "Bar 3 of 12");
});

test("a lone last bar of quarters is a group of its own", () => {
  const three = parsePhrase("\\time 4/4 \\key c \\major c'4 c'4 c'4 c'4 | d'4 d'4 d'4 d'4 | e'4 e'4 e'4 e'4");
  assert.deepEqual(
    barGroups(three).map((g) => [g.bar, g.phrase.bars.length]),
    [
      [1, 2],
      [3, 1],
    ],
  );
});

test("nextGroup goes through a series' groups, on from its last to the next series' first, and ends after series 3", () => {
  assert.deepEqual(nextGroup(1, 0, 42), { series: 1, group: 1 });
  assert.deepEqual(nextGroup(1, 40, 42), { series: 1, group: 41 });
  assert.deepEqual(nextGroup(1, 41, 42), { series: 2, group: 0 });
  assert.deepEqual(nextGroup(2, 9, 10), { series: 3, group: 0 });
  assert.equal(nextGroup(3, 9, 10), undefined);
  assert.equal(seriesGroups(2, 1, piano.start).length, 10);
});

test("nextGroup and seriesGroups name an unknown series", () => {
  assert.throws(() => nextGroup(4, 0, 1), (e: unknown) => e instanceof RangeError && /series: 4/.test(e.message));
  assert.throws(() => seriesGroups(0, 1, C4_C6), (e: unknown) => e instanceof RangeError && /series: 0/.test(e.message));
});