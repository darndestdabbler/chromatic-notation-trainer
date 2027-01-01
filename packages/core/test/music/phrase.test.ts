import { test } from "node:test";
import assert from "node:assert/strict";
import { add, barLength, barTime, duration, midiNumber, noteDuration, parsePhrase } from "../../src/index.ts";
import { phrases, subsetOnly } from "./phrases.ts";

test("barTime counts a bar in quarters when it can, else in eighths", () => {
  assert.deepEqual(barTime(4, 8), { beats: 2, beatUnit: 4 });
  assert.deepEqual(barTime(8, 8), { beats: 4, beatUnit: 4 });
  assert.deepEqual(barTime(3, 8), { beats: 3, beatUnit: 8 });
  assert.deepEqual(barTime(3, 4), { beats: 3, beatUnit: 4 });
  assert.deepEqual(barTime(1, 1), { beats: 4, beatUnit: 4 });
  assert.deepEqual(barTime(2, 2), { beats: 4, beatUnit: 4 });
});

test("barTime's bar holds exactly its notes, for each count 1 to 8 and each value", () => {
  for (let count = 1; count <= 8; count++) {
    for (const base of [1, 2, 4, 8]) {
      const notes = Array.from({ length: count }, () => ({ pitch: null, base, dots: 0, tie: false }));
      const total = notes.map(noteDuration).reduce(add, duration(0, 1));
      assert.deepEqual(total, barLength(barTime(count, base)), `${count} of ${base}`);
    }
  }
});

test("barTime names a bad count or base", () => {
  for (const count of [0, 9, 2.5]) assert.throws(() => barTime(count, 4), (e: unknown) => e instanceof RangeError && /count/.test(e.message));
  for (const base of [3, 16]) assert.throws(() => barTime(4, base), (e: unknown) => e instanceof RangeError && /base/.test(e.message));
});

test("midiNumber puts c' on middle C and counts octave marks and alterations", () => {
  assert.equal(midiNumber({ step: "c", alter: 0, octave: 1 }), 60);
  assert.equal(midiNumber({ step: "c", alter: 0, octave: 0 }), 48);
  assert.equal(midiNumber({ step: "a", alter: 0, octave: 1 }), 69);
  assert.equal(midiNumber({ step: "f", alter: 1, octave: 1 }), 66);
  assert.equal(midiNumber({ step: "b", alter: -1, octave: -1 }), 46);
  assert.equal(midiNumber({ step: "c", alter: 0, octave: 3 }), 84);
});

test("barLength is beats over the beat unit", () => {
  assert.deepEqual(barLength({ beats: 4, beatUnit: 4 }), duration(1, 1));
  assert.deepEqual(barLength({ beats: 3, beatUnit: 4 }), duration(3, 4));
  assert.deepEqual(barLength({ beats: 6, beatUnit: 8 }), duration(3, 4));
});

test("noteDuration is the note's base with its dots", () => {
  assert.deepEqual(noteDuration({ pitch: null, base: 8, dots: 1, tie: false }), duration(3, 16));
  assert.deepEqual(noteDuration({ pitch: { step: "c", alter: 0, octave: 1 }, base: 2, dots: 0, tie: false }), duration(1, 2));
});

test("every bar of every table phrase adds up to its time signature", () => {
  for (const text of [...phrases.map((p) => p.text), ...subsetOnly]) {
    const phrase = parsePhrase(text);
    phrase.bars.forEach((bar, i) => {
      const total = bar.map(noteDuration).reduce(add, duration(0, 1));
      assert.deepEqual(total, barLength(phrase.time), `${text}, bar ${i + 1}`);
    });
  }
});

test("the four-bar phrases have four bars", () => {
  for (const { name, text } of phrases) assert.equal(parsePhrase(text).bars.length, 4, name);
});
