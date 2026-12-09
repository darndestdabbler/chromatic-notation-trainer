import { test } from "node:test";
import assert from "node:assert/strict";
import { nextNote, relativePitch, scalePitchClasses } from "../../src/instruments/assist.ts";
import type { Key, Note, Phrase, Step } from "../../src/music/phrase.ts";

const note = (step: Step, base = 4, extra: Partial<Note> = {}): Note => ({
  pitch: { step, alter: 0, octave: 1 },
  base,
  dots: 0,
  tie: false,
  ...extra,
});
const rest = (base = 4): Note => ({ pitch: null, base, dots: 0, tie: false });
const phraseOf = (...bars: Note[][]): Phrase => ({
  time: { beats: 4, beatUnit: 4 },
  key: { tonic: { step: "c", alter: 0 }, mode: "major" },
  bars,
});

// Starts at beats 0 (c), 1 (d), a rest at 2, 3 (e); the next bar's f at 4, a dotted half g at 5, tied into the
// next bar's quarter g (no start of its own) at 8, and a last a at 9.
const PHRASE = phraseOf(
  [note("c"), note("d"), rest(), note("e")],
  [note("f"), note("g", 2, { dots: 1, tie: true })],
  [note("g"), note("a", 2, { dots: 1 })],
);

test("nextNote: before the first note, and before the pass, is the first", () => {
  assert.deepEqual(nextNote(PHRASE, -2), { bar: 0, note: 0 });
  assert.deepEqual(nextNote(PHRASE, null), { bar: 0, note: 0 });
  assert.deepEqual(nextNote(PHRASE, undefined), { bar: 0, note: 0 });
});

test("nextNote: just before and just after a start, the note of that start", () => {
  assert.deepEqual(nextNote(PHRASE, 0.9), { bar: 0, note: 1 });
  assert.deepEqual(nextNote(PHRASE, 1.1), { bar: 0, note: 1 });
  assert.deepEqual(nextNote(PHRASE, 3.9), { bar: 1, note: 0 });
});

test("nextNote: midway between two starts, the later", () => {
  assert.deepEqual(nextNote(PHRASE, 0.5), { bar: 0, note: 1 });
  assert.deepEqual(nextNote(PHRASE, 3.5), { bar: 1, note: 0 });
});

test("nextNote: across a rest, never the rest", () => {
  // The rest starts at 2: 1.9 is still nearer d at 1 than e at 3; 2.1 nearer e.
  assert.deepEqual(nextNote(PHRASE, 1.9), { bar: 0, note: 1 });
  assert.deepEqual(nextNote(PHRASE, 2), { bar: 0, note: 3 });
  assert.deepEqual(nextNote(PHRASE, 2.1), { bar: 0, note: 3 });
});

test("nextNote: a tied note's continuation is not a start", () => {
  // The tied g starts at 5 and goes on at 8; past 7, midway to a's start at 9, the next note is a, never the continuation.
  assert.deepEqual(nextNote(PHRASE, 7.9), { bar: 2, note: 1 });
  assert.deepEqual(nextNote(PHRASE, 6.9), { bar: 1, note: 1 });
});

test("nextNote: past the last note, the last", () => {
  assert.deepEqual(nextNote(PHRASE, 11.5), { bar: 2, note: 1 });
  assert.deepEqual(nextNote(PHRASE, 40), { bar: 2, note: 1 });
});

test("nextNote: a part with no note has none", () => {
  assert.equal(nextNote(phraseOf([rest(1)]), 0), undefined);
});

const TONICS: { step: Step; alter: number }[] = [
  { step: "c", alter: 0 }, { step: "c", alter: 1 }, { step: "d", alter: 0 }, { step: "e", alter: -1 },
  { step: "e", alter: 0 }, { step: "f", alter: 0 }, { step: "f", alter: 1 }, { step: "g", alter: 0 },
  { step: "a", alter: -1 }, { step: "a", alter: 0 }, { step: "b", alter: -1 }, { step: "b", alter: 0 },
];

test("scalePitchClasses: each major key's seven, from its tonic", () => {
  TONICS.forEach((tonic, pc) => {
    const key: Key = { tonic, mode: "major" };
    assert.deepEqual(scalePitchClasses(key), [0, 2, 4, 5, 7, 9, 11].map((i) => (pc + i) % 12));
  });
  assert.deepEqual(scalePitchClasses({ tonic: { step: "g", alter: 0 }, mode: "major" }), [7, 9, 11, 0, 2, 4, 6]);
});

test("scalePitchClasses: each natural minor key's seven, from its tonic", () => {
  TONICS.forEach((tonic, pc) => {
    const key: Key = { tonic, mode: "minor" };
    assert.deepEqual(scalePitchClasses(key), [0, 2, 3, 5, 7, 8, 10].map((i) => (pc + i) % 12));
  });
  // A minor: the white keys.
  assert.deepEqual(scalePitchClasses({ tonic: { step: "a", alter: 0 }, mode: "minor" }), [9, 11, 0, 2, 4, 5, 7]);
});

test("scalePitchClasses: a tonic spelled across C, as B-sharp and C-flat, is read by its pitch class", () => {
  assert.deepEqual(scalePitchClasses({ tonic: { step: "b", alter: 1 }, mode: "major" })[0], 0);
  assert.deepEqual(scalePitchClasses({ tonic: { step: "c", alter: -1 }, mode: "major" })[0], 11);
});

// MIDI: B4 71, C5 72, E4 64, B-flat4 70, F-sharp4 66; C4 60 the octave set.
test("relativePitch: a step across the octave's C goes to the nearer octave", () => {
  assert.equal(relativePitch(0, 71, 60), 72); // B4 then C: C5
  assert.equal(relativePitch(11, 72, 60), 71); // C5 then B: B4
});

test("relativePitch: a tritone goes upward", () => {
  assert.equal(relativePitch(10, 64, 60), 70); // E4 then B-flat: B-flat4
  assert.equal(relativePitch(0, 66, 60), 72); // F-sharp4 then C: C5
});

test("relativePitch: the same pitch class again is the same note", () => {
  assert.equal(relativePitch(2, 74, 60), 74);
});

test("relativePitch: a first note, with none played before it, is in the octave set", () => {
  assert.equal(relativePitch(11, undefined, 60), 71);
  assert.equal(relativePitch(0, undefined, 72), 72);
});
