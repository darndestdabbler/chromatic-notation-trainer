import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  keyScale,
  loadNotation,
  majorKey,
  mandolin,
  midiNumber,
  phraseScene,
  piano,
  scalePitches,
  type Instrument,
  type Pitch,
} from "../../src/index.ts";

/** Pitches as names: the step, "is" a sharp, "es" a flat, then the octave as LilyPond marks it. */
const names = (pitches: Pitch[]) =>
  pitches.map(
    (p) =>
      p.step +
      (p.alter > 0 ? "is" : p.alter < 0 ? "es" : "") +
      (p.octave > 0 ? "'".repeat(p.octave) : ",".repeat(-p.octave)),
  );

test("majorKey reads a tonic's letter and its sharp or flat", () => {
  assert.deepEqual(majorKey("C"), { tonic: { step: "c", alter: 0 }, mode: "major" });
  assert.deepEqual(majorKey("Bb"), { tonic: { step: "b", alter: -1 }, mode: "major" });
  assert.deepEqual(majorKey("F#"), { tonic: { step: "f", alter: 1 }, mode: "major" });
});

test("majorKey names a name that is not a tonic", () => {
  for (const bad of ["H", "c", "", "C##", "Bbb", "G major"]) {
    assert.throws(() => majorKey(bad), (e: unknown) => e instanceof RangeError && /unknown key/.test(e.message), bad);
  }
});

test("scalePitches gives C, G, F, D and A major from middle C to the C above, both included, spelled in the key", () => {
  const C4_C5 = { lowest: 60, highest: 72 };
  const expected: Record<string, string[]> = {
    C: ["c'", "d'", "e'", "f'", "g'", "a'", "b'", "c''"],
    G: ["c'", "d'", "e'", "fis'", "g'", "a'", "b'", "c''"],
    F: ["c'", "d'", "e'", "f'", "g'", "a'", "bes'", "c''"],
    D: ["cis'", "d'", "e'", "fis'", "g'", "a'", "b'"],
    A: ["cis'", "d'", "e'", "fis'", "gis'", "a'", "b'"],
  };
  for (const [key, pitches] of Object.entries(expected)) {
    const scale = scalePitches(key, C4_C5);
    assert.deepEqual(names(scale), pitches, key);
    scale.forEach((p, i) => i > 0 && assert.ok(midiNumber(p) > midiNumber(scale[i - 1]), `rising: ${key}`));
  }
});

test("scalePitches spells B-flat major's fourth as e-flat and F-sharp major's seventh as e-sharp", () => {
  assert.deepEqual(names(scalePitches("Bb", { lowest: 58, highest: 70 })), [
    "bes", "c'", "d'", "ees'", "f'", "g'", "a'", "bes'",
  ]);
  assert.deepEqual(names(scalePitches("F#", { lowest: 65, highest: 66 })), ["eis'", "fis'"]);
});

test("scalePitches keeps to the range, both ends included, and is empty when no scale pitch is in it", () => {
  assert.deepEqual(names(scalePitches("C", { lowest: 62, highest: 65 })), ["d'", "e'", "f'"]);
  assert.deepEqual(scalePitches("C", { lowest: 61, highest: 61 }), []);
});

test("scalePitches names an unknown tonic", () => {
  assert.throws(() => scalePitches("H", { lowest: 60, highest: 72 }), /unknown key: "H"/);
});


/** Each beginner key's scale for the piano and the mandolin, tonic to tonic, as names. */
const KEY_SCALES: [Instrument, string, string[]][] = [
  [piano, "C", ["c'", "d'", "e'", "f'", "g'", "a'", "b'", "c''"]],
  [piano, "G", ["g'", "a'", "b'", "c''", "d''", "e''", "fis''", "g''"]],
  [piano, "F", ["f'", "g'", "a'", "bes'", "c''", "d''", "e''", "f''"]],
  [mandolin, "G", ["g'", "a'", "b'", "c''", "d''", "e''", "fis''", "g''"]],
  [mandolin, "D", ["d'", "e'", "fis'", "g'", "a'", "b'", "cis''", "d''"]],
  [mandolin, "A", ["a'", "b'", "cis''", "d''", "e''", "fis''", "gis''", "a''"]],
];

test("keyScale gives each beginner key of the piano and the mandolin, tonic to tonic, from the starting range and inside the range", () => {
  for (const [instrument, key, expected] of KEY_SCALES) {
    const where = `${instrument.id} ${key}`;
    assert.ok(instrument.keys.includes(key), where);
    const phrase = keyScale(key, instrument);
    assert.deepEqual(phrase.key, majorKey(key), where);
    assert.deepEqual(phrase.time, { beats: 8, beatUnit: 4 }, where);
    assert.equal(phrase.bars.length, 1, where);
    const bar = phrase.bars[0];
    assert.ok(bar.every((note) => note.base === 4 && note.dots === 0 && !note.tie), where);
    assert.deepEqual(names(bar.map((note) => note.pitch!)), expected, where);
    const midis = bar.map((note) => midiNumber(note.pitch!));
    assert.equal(midis[7], midis[0] + 12, `an octave: ${where}`);
    assert.ok(midis[0] >= instrument.start.lowest && midis[0] <= instrument.start.highest, `from the starting range: ${where}`);
    assert.ok(midis.every((m) => m >= instrument.range.lowest && m <= instrument.range.highest), `inside the range: ${where}`);
  }
});

test("keyScale starts from the lowest tonic in the starting range whose octave is in range", () => {
  const wide = { ...piano, start: { lowest: 48, highest: 84 } } as Instrument;
  assert.equal(midiNumber(keyScale("C", wide).bars[0][0].pitch!), 48);
  const high = { ...piano, start: { lowest: 72, highest: 84 } } as Instrument;
  assert.equal(midiNumber(keyScale("C", high).bars[0][0].pitch!), 72);
});

test("keyScale names a key with no tonic in the starting range whose octave fits", () => {
  const narrow = { ...piano, start: { lowest: 61, highest: 61 } } as Instrument;
  assert.throws(() => keyScale("C", narrow), (e: unknown) => e instanceof RangeError && /C major/.test(e.message));
  const top = { ...piano, start: { lowest: 84, highest: 84 } } as Instrument;
  assert.throws(() => keyScale("C", top), RangeError);
});

test("keyScale's phrase draws with the existing renderer, a head for each of its eight notes", () => {
  const kite = loadNotation(
    JSON.parse(readFileSync(join(import.meta.dirname, "..", "..", "fixtures", "kite-4-369-config.json"), "utf8")),
  );
  for (const [instrument, key] of KEY_SCALES) {
    const scene = phraseScene(kite, keyScale(key, instrument), Infinity);
    assert.equal(scene.lines.length, 1);
    assert.deepEqual(
      [...new Set(scene.lines[0].heads.map((h) => h.note))],
      [0, 1, 2, 3, 4, 5, 6, 7],
      `${instrument.id} ${key}`,
    );
  }
});