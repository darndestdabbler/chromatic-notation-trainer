import { test } from "node:test";
import assert from "node:assert/strict";
import { curriculum, mandolin, piano, practicePass, seriesGroups } from "../../src/index.ts";

const C4_C6 = { lowest: 60, highest: 84 };
/** A group's first note's value: 1 whole, 2 half, 4 quarter. */
const value = (group: { phrase: { bars: { base: number }[][] } }) => group.phrase.bars[0][0].base;
const all = curriculum.series.flatMap((s) => seriesGroups(s.id, 7, C4_C6));
const whole = all.find((g) => value(g) === 1)!;
const quarter = all.find((g) => value(g) === 4)!;

const LISTEN_BEATS = ["listen-beats", "Listen (to beats)"];
const LISTEN_NOTES = ["listen-notes", "Listen (to notes)"];
const TRY_FINGERING = ["try-fingering", "Now you try (fingering only)"];
const TRY_PLAYING = ["try-playing", "Now you try (playing)"];
const MANDOLIN_PASSES = [LISTEN_BEATS, LISTEN_NOTES, TRY_FINGERING, TRY_FINGERING, TRY_PLAYING];
const PIANO_PASSES = [LISTEN_BEATS, LISTEN_NOTES, TRY_PLAYING, TRY_PLAYING, TRY_PLAYING];

const passes = (group: typeof whole, count: number, instrument = mandolin) =>
  Array.from({ length: count }, (_, k) => {
    const pass = practicePass(group, k, instrument);
    return [pass.phase, pass.words, pass.speed];
  });

test("practicePass gives a quarter group on the mandolin its ten passes: the five phases at half speed, then again at 1x", () => {
  assert.deepEqual(passes(quarter, 10), [
    ...MANDOLIN_PASSES.map((p) => [...p, 0.5]),
    ...MANDOLIN_PASSES.map((p) => [...p, 1]),
  ]);
});

test("practicePass gives a group of whole notes its five passes at 1x only", () => {
  assert.deepEqual(passes(whole, 5), MANDOLIN_PASSES.map((p) => [...p, 1]));
});

test("practicePass makes the piano's fingering passes playing passes", () => {
  assert.deepEqual(passes(quarter, 10, piano), [
    ...PIANO_PASSES.map((p) => [...p, 0.5]),
    ...PIANO_PASSES.map((p) => [...p, 1]),
  ]);
  assert.deepEqual(passes(whole, 5, piano), PIANO_PASSES.map((p) => [...p, 1]));
});

test("practicePass goes round again after the recipe's last pass", () => {
  assert.deepEqual(passes(quarter, 30).slice(10, 20), passes(quarter, 10));
  assert.deepEqual(passes(quarter, 30).slice(20), passes(quarter, 10));
  assert.deepEqual(passes(whole, 12).slice(5, 10), passes(whole, 5));
  assert.deepEqual(practicePass(whole, 1000, mandolin), practicePass(whole, 0, mandolin));
});

test("practicePass gives every series' groups but whole notes' half speed first, like quarters", () => {
  for (const series of curriculum.series) {
    for (const group of seriesGroups(series.id, 3, C4_C6).filter((g) => value(g) !== 1)) {
      assert.deepEqual(passes(group, 10), passes(quarter, 10), `series ${series.id} bar ${group.bar}`);
    }
  }
});

test("practicePass names a pass that is not a whole number from 0", () => {
  for (const k of [-1, 1.5]) {
    assert.throws(() => practicePass(quarter, k, piano), (e: unknown) => e instanceof RangeError && /pass/.test(e.message));
  }
});
