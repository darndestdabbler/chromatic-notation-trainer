import { test } from "node:test";
import assert from "node:assert/strict";
import {
  barGroups,
  cardBefore,
  curriculum,
  generateExercise,
  groupInWords,
  majorKey,
  mandolin,
  midiNumber,
  nextGroup,
  parsePhrase,
  piano,
  programPlaces,
  scalePhrase,
  seriesGroups,
  songGroups,
  songIn,
  type ExerciseParams,
} from "../../src/index.ts";

const C4_C6 = { lowest: 60, highest: 84 };
/** The mandolin's span as the app gives it: C4 to C6 within its range. */
const MANDOLIN_SPAN = { lowest: 60, highest: 83 };
const SEEDS = [1, 7, 42, 2026, 123456];

/** Each run of seven: its name, sequence, notes a bar, rhythm and rhythm type. */
const RUN: [string, ExerciseParams["sequenceType"], number, ExerciseParams["rhythm"], ExerciseParams["rhythmType"]][] = [
  ["Whole notes", "scale", 1, "whole", "uniform"],
  ["Two halves, one pitch", "scale", 2, "half", "uniform"],
  ["Four quarters, one pitch", "scale", 4, "quarter", "uniform"],
  ["Two halves, two pitches", "distinct", 2, "half", "uniform"],
  ["Quarter, quarter, half", "distinct", 3, "quarter", "quarter-quarter-half"],
  ["Four quarters, four pitches", "distinct", 4, "quarter", "uniform"],
  ["The whole scale", "whole-scale", 4, "quarter", "uniform"],
];

test("the curriculum has series 1 to 14: the run of seven in C major, then again in the chromatic scale, each one preset", () => {
  assert.deepEqual(
    curriculum.series.map((s) => s.id),
    Array.from({ length: 14 }, (_, i) => i + 1),
  );
  curriculum.series.forEach((series, i) => {
    const [name, sequenceType, notesPerMeasure, rhythm, rhythmType] = RUN[i % 7];
    const domain: Partial<ExerciseParams> = i < 7 ? { pitchDomain: "scale", key: "C" } : { pitchDomain: "chromatic" };
    assert.equal(series.name, name, `series ${series.id}`);
    assert.deepEqual(series.params, { notesPerMeasure, rhythm, sequenceType, rhythmType, ...domain }, `series ${series.id}`);
  });
});

/** Each run's groups, as the bars in each: C major's, then the chromatic scale's. */
const C_MAJOR_GROUPS = [Array(8).fill(1), Array(8).fill(1), Array(8).fill(1), [1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1], [2]];
const CHROMATIC_GROUPS = [Array(13).fill(1), Array(13).fill(1), Array(13).fill(1), [1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1], [2, 2]];

test("each series is a run of one-bar groups, the whole scale's two bars a group: C major 8, 8, 8, 4, 4, 4 and 2 bars, chromatic 13, 13, 13, 4, 4, 4 and 4", () => {
  for (const range of [C4_C6, MANDOLIN_SPAN]) {
    for (const seed of SEEDS) {
      const groups = curriculum.series.map((s) => seriesGroups(s.id, seed, range).map((g) => g.phrase.bars.length));
      assert.deepEqual(groups, [...C_MAJOR_GROUPS, ...CHROMATIC_GROUPS], `${JSON.stringify(range)} seed ${seed}`);
    }
  }
  assert.deepEqual(
    seriesGroups(14, 7, C4_C6).map((g) => g.bar),
    [1, 3],
  );
});

test("a series' run is its preset's exercise's bars in order for the same seed, each group in its time and key", () => {
  for (const series of curriculum.series) {
    for (const seed of SEEDS) {
      const exercise = generateExercise(series.params, seed, C4_C6);
      const groups = seriesGroups(series.id, seed, C4_C6);
      assert.deepEqual(groups.flatMap((g) => g.phrase.bars), exercise.bars, `series ${series.id} seed ${seed}`);
      for (const g of groups) {
        assert.deepEqual([g.phrase.time, g.phrase.key], [{ beats: 4, beatUnit: 4 }, majorKey("C")], `series ${series.id}`);
      }
      assert.deepEqual(seriesGroups(series.id, seed, C4_C6), groups, `the same seed, the same run: series ${series.id}`);
    }
  }
});

test("C major's series are in C major from C4 to C5, and the chromatic series in the thirteen from C4 to C5", () => {
  for (const series of curriculum.series) {
    const heard = new Set(seriesGroups(series.id, 3, C4_C6).flatMap((g) => g.phrase.bars.flat().map((n) => midiNumber(n.pitch!))));
    const octave = series.id <= 7 ? [60, 62, 64, 65, 67, 69, 71, 72] : Array.from({ length: 13 }, (_, i) => 60 + i);
    assert.ok([...heard].every((midi) => octave.includes(midi)), `series ${series.id}`);
  }
});

test("the series' groups name their place in words", () => {
  const words = (series: number, index: number) => groupInWords(seriesGroups(series, 7, C4_C6), index, series);
  assert.equal(words(1, 0), "Series 1 · bar 1 of 8");
  assert.equal(words(1, 7), "Series 1 · bar 8 of 8");
  assert.equal(words(4, 2), "Series 4 · bar 3 of 4");
  assert.equal(words(7, 0), "Series 7 · bars 1–2 of 2");
  assert.equal(words(8, 12), "Series 8 · bar 13 of 13");
  assert.equal(words(14, 0), "Series 14 · bars 1–2 of 4");
  assert.equal(words(14, 1), "Series 14 · bars 3–4 of 4");
});

test("nextGroup goes through each series' groups, on from its last to the next series' first, through Frère Jacques after series 3, from series 7 to 8, and ends after series 14", () => {
  const order: string[] = [];
  let at: { series: number; group: number; song?: string } | undefined = { series: 1, group: 0 };
  while (at) {
    order.push(at.song ? `${at.song}.${at.group}` : `${at.series}.${at.group}`);
    const count = at.song
      ? songGroups(at.song, "C", "root", piano).length
      : seriesGroups(at.series, 1, C4_C6).length;
    at = nextGroup(at.series, at.group, count, at.song);
  }
  assert.equal(order.length, 8 * 3 + 4 + 4 * 3 + 1 + 13 * 3 + 4 * 3 + 2);
  assert.deepEqual(order.slice(23, 29), [
    "3.7",
    "frere-jacques.0",
    "frere-jacques.1",
    "frere-jacques.2",
    "frere-jacques.3",
    "4.0",
  ]);
  assert.deepEqual(order.slice(40, 42), ["7.0", "8.0"]);
  assert.equal(order.at(-1), "14.1");
  assert.deepEqual(nextGroup(3, 7, 8), { series: 3, group: 0, song: "frere-jacques" });
  assert.deepEqual(nextGroup(3, 0, 4, "frere-jacques"), { series: 3, group: 1, song: "frere-jacques" });
  assert.deepEqual(nextGroup(3, 3, 4, "frere-jacques"), { series: 4, group: 0 });
  assert.deepEqual(nextGroup(2, 7, 8), { series: 3, group: 0 });
  assert.deepEqual(nextGroup(7, 0, 1), { series: 8, group: 0 });
  assert.deepEqual(nextGroup(8, 11, 13), { series: 8, group: 12 });
  assert.equal(nextGroup(14, 1, 2), undefined);
});

test("programPlaces gives the program's fifteen places, Frère Jacques fourth, after series 3", () => {
  const places = programPlaces();
  assert.equal(places.length, 15);
  assert.deepEqual(places[3], { series: 3, song: "frere-jacques", name: "Frère Jacques" });
  assert.deepEqual(places[0], { series: 1, name: curriculum.series[0].name });
  assert.deepEqual(places.at(-1), { series: 14, name: curriculum.series[13].name });
});

test("programPlaces is the order nextGroup walks from series 1's first group", () => {
  const met: string[] = [];
  let at: { series: number; group: number; song?: string } | undefined = { series: 1, group: 0 };
  while (at) {
    const place = `${at.series}${at.song ? `.${at.song}` : ""}`;
    if (met.at(-1) !== place) met.push(place);
    const count = at.song
      ? songGroups(at.song, "C", "root", piano).length
      : seriesGroups(at.series, 1, C4_C6).length;
    at = nextGroup(at.series, at.group, count, at.song);
  }
  assert.deepEqual(
    met,
    programPlaces().map((p) => `${p.series}${p.song ? `.${p.song}` : ""}`),
  );
});

test("songGroups gives Frère Jacques as four two-bar groups of the part, the melody's bars alongside", () => {
  for (const instrument of [piano, mandolin]) {
    for (const key of instrument.keys) {
      for (const part of ["root", "root-and-fifth"] as const) {
        const moved = songIn("frere-jacques", key, part, instrument);
        const groups = songGroups("frere-jacques", key, part, instrument);
        assert.deepEqual(
          groups.map((g) => g.bar),
          [1, 3, 5, 7],
          `${key} on ${instrument.name}, ${part}`,
        );
        groups.forEach((g, i) => {
          assert.deepEqual(g.phrase, { ...moved.part, bars: moved.part.bars.slice(2 * i, 2 * i + 2) });
          assert.deepEqual(g.melody, { ...moved.melody, bars: moved.melody.bars.slice(2 * i, 2 * i + 2) });
          assert.equal(g.phrase.bars.length, 2);
        });
      }
    }
  }
});

test("nextGroup and songGroups name an unknown song", () => {
  assert.throws(() => nextGroup(3, 0, 4, "greensleeves"), { name: "RangeError", message: /greensleeves/ });
  assert.throws(() => songGroups("greensleeves", "C", "root", piano), { name: "RangeError", message: /greensleeves/ });
});

test("cardBefore gives the scale card before series 1 (C major) and series 8 (chromatic), and none before the others", () => {
  for (const range of [C4_C6, MANDOLIN_SPAN]) {
    assert.deepEqual(cardBefore(1, range), scalePhrase("scale", "C", range));
    assert.deepEqual(cardBefore(8, range), scalePhrase("chromatic", "C", range));
    for (const series of curriculum.series.filter((s) => s.id !== 1 && s.id !== 8)) {
      assert.equal(cardBefore(series.id, range), undefined, `series ${series.id}`);
    }
  }
  assert.equal(cardBefore(1, C4_C6)!.bars[0].length, 8);
  assert.equal(cardBefore(8, C4_C6)!.bars[0].length, 13);
});

test("seriesGroups, nextGroup and cardBefore name an unknown series", () => {
  const named = (n: number) => (e: unknown) => e instanceof RangeError && new RegExp(`series: ${n}$`).test(e.message);
  assert.throws(() => seriesGroups(0, 1, C4_C6), named(0));
  assert.throws(() => seriesGroups(15, 1, C4_C6), named(15));
  assert.throws(() => nextGroup(15, 0, 1), named(15));
  assert.throws(() => cardBefore(15, C4_C6), named(15));
});

test("an à la carte exercise is one run of one-bar groups, quarters too, named with no series", () => {
  const scale = generateExercise(
    { notesPerMeasure: 4, rhythm: "quarter", pitchDomain: "scale", sequenceType: "random", rhythmType: "uniform", key: "G" },
    3,
    piano.start,
  );
  const groups = barGroups(scale);
  assert.deepEqual(
    groups.map((g) => [g.bar, g.phrase.bars]),
    [0, 1, 2, 3].map((b) => [b + 1, [scale.bars[b]]]),
  );
  assert.equal(groupInWords(groups, 1), "Bar 2 of 4");
  assert.equal(groupInWords(barGroups(scale, 2), 1), "Bars 3–4 of 4");
});

test("barGroups of two leaves a lone last bar a group of its own", () => {
  const three = parsePhrase("\\time 4/4 \\key c \\major c'4 c'4 c'4 c'4 | d'4 d'4 d'4 d'4 | e'4 e'4 e'4 e'4");
  assert.deepEqual(
    barGroups(three, 2).map((g) => [g.bar, g.phrase.bars.length]),
    [
      [1, 2],
      [3, 1],
    ],
  );
});
