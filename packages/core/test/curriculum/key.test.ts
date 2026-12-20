import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  chromaticPitches,
  keyLesson,
  loadNotation,
  majorKey,
  mandolin,
  midiNumber,
  phraseScene,
  piano,
  scaleOctave,
  scalePhrase,
  scalePitches,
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

test("chromaticPitches gives every semitone in a range, both ends included, spelled with sharps", () => {
  assert.deepEqual(names(chromaticPitches({ lowest: 59, highest: 66 })), ["b", "c'", "cis'", "d'", "dis'", "e'", "f'", "fis'"]);
  assert.deepEqual(names(chromaticPitches({ lowest: 47, highest: 48 })), ["b,", "c"]);
  assert.deepEqual(chromaticPitches({ lowest: 61, highest: 60 }), []);
  const midis = chromaticPitches({ lowest: 48, highest: 84 }).map(midiNumber);
  assert.deepEqual(midis, Array.from({ length: 37 }, (_, i) => 48 + i));
});

const C_MAJOR_OCTAVE = ["c'", "d'", "e'", "f'", "g'", "a'", "b'", "c''"];
const CHROMATIC_OCTAVE = ["c'", "cis'", "d'", "dis'", "e'", "f'", "fis'", "g'", "gis'", "a'", "ais'", "b'", "c''"];

test("scaleOctave gives C major's eight and the chromatic thirteen from C4 over C4 to C6 and the mandolin's C4 to B5", () => {
  for (const range of [{ lowest: 60, highest: 84 }, { lowest: 60, highest: 83 }, { lowest: 55, highest: 76 }]) {
    assert.deepEqual(names(scaleOctave("scale", "C", range)), C_MAJOR_OCTAVE, JSON.stringify(range));
    assert.deepEqual(names(scaleOctave("chromatic", "C", range)), CHROMATIC_OCTAVE, JSON.stringify(range));
  }
});

test("scaleOctave starts from the lowest tonic whose octave is in range, spells the scale in its key, and the chromatic from C whatever the key", () => {
  assert.deepEqual(names(scaleOctave("scale", "C", { lowest: 48, highest: 84 })).slice(0, 2), ["c", "d"]);
  assert.deepEqual(names(scaleOctave("scale", "G", { lowest: 60, highest: 84 })), ["g'", "a'", "b'", "c''", "d''", "e''", "fis''", "g''"]);
  assert.deepEqual(names(scaleOctave("scale", "F", { lowest: 60, highest: 84 })), ["f'", "g'", "a'", "bes'", "c''", "d''", "e''", "f''"]);
  assert.deepEqual(names(scaleOctave("chromatic", "G", { lowest: 60, highest: 84 })), CHROMATIC_OCTAVE);
});

test("scaleOctave names a range with no tonic's octave in it", () => {
  assert.throws(
    () => scaleOctave("scale", "C", { lowest: 62, highest: 80 }),
    (e: unknown) => e instanceof RangeError && /the C major scale's octave: 62 to 80/.test(e.message),
  );
  assert.throws(
    () => scaleOctave("chromatic", "C", { lowest: 61, highest: 72 }),
    (e: unknown) => e instanceof RangeError && /the chromatic scale's octave: 61 to 72/.test(e.message),
  );
  assert.throws(() => scaleOctave("scale", "H", { lowest: 60, highest: 72 }), /unknown key: "H"/);
});


/** The piano's and the mandolin's span as the app gives it: C4 to C6 within each instrument's range. */
const SPANS = [piano, mandolin].map((i) => ({ lowest: Math.max(60, i.range.lowest), highest: Math.min(84, i.range.highest) }));

test("scalePhrase gives C major's eight quarters from C4 to C5 in one 8/4 bar, and the chromatic thirteen in one 13/4 bar in C major", () => {
  for (const range of SPANS) {
    const where = JSON.stringify(range);
    const major = scalePhrase("scale", "C", range);
    assert.deepEqual([major.time, major.key], [{ beats: 8, beatUnit: 4 }, majorKey("C")], where);
    assert.equal(major.bars.length, 1, where);
    assert.deepEqual(names(major.bars[0].map((note) => note.pitch!)), C_MAJOR_OCTAVE, where);
    const chromatic = scalePhrase("chromatic", "G", range);
    assert.deepEqual([chromatic.time, chromatic.key], [{ beats: 13, beatUnit: 4 }, majorKey("C")], where);
    assert.equal(chromatic.bars.length, 1, where);
    assert.deepEqual(names(chromatic.bars[0].map((note) => note.pitch!)), CHROMATIC_OCTAVE, where);
    for (const note of [...major.bars[0], ...chromatic.bars[0]]) {
      assert.deepEqual([note.base, note.dots, note.tie], [4, 0, false], where);
    }
  }
  assert.deepEqual(scalePhrase("scale", "G", SPANS[0]).key, majorKey("G"));
});

test("scalePhrase names a range with no octave", () => {
  assert.throws(() => scalePhrase("chromatic", "C", { lowest: 61, highest: 72 }), /the chromatic scale's octave/);
});

test("scalePhrase's phrase draws with the existing renderer, a head for each of its notes", () => {
  const kite = loadNotation(
    JSON.parse(readFileSync(join(import.meta.dirname, "..", "..", "fixtures", "kite-4-369-config.json"), "utf8")),
  );
  for (const [domain, count] of [["scale", 8], ["chromatic", 13]] as const) {
    const scene = phraseScene(kite, scalePhrase(domain, "C", SPANS[1]), Infinity);
    assert.equal(scene.lines.length, 1, domain);
    assert.deepEqual(
      [...new Set(scene.lines[0].heads.map((h) => h.note))],
      Array.from({ length: count }, (_, i) => i),
      domain,
    );
  }
});
test("keyLesson gives C major's lesson on the piano: its scale C to C, Frère Jacques' four bars in C and in G", () => {
  const { scale, tunes } = keyLesson("C", piano, { lowest: 60, highest: 84 });
  assert.deepEqual(names(scale.bars[0].map((n) => n.pitch!)), ["c'", "d'", "e'", "f'", "g'", "a'", "b'", "c''"]);
  assert.deepEqual(scale.key, majorKey("C"));
  assert.deepEqual(tunes.map((t) => t.key), ["C", "G"]);
  for (const tune of tunes) {
    assert.equal(tune.melody.bars.length, 4, tune.key);
    assert.deepEqual(tune.melody.key, majorKey(tune.key));
  }
  assert.deepEqual(names(tunes[0].melody.bars[0].map((n) => n.pitch!)), ["c'", "d'", "e'", "c'"]);
  assert.deepEqual(names(tunes[0].melody.bars[2].map((n) => n.pitch!)), ["e'", "f'", "g'"]);
  // Down a fourth, the shorter way: a song is its melody alone, and the melody lies in the piano's range there.
  assert.deepEqual(names(tunes[1].melody.bars[0].map((n) => n.pitch!)), ["g", "a", "b", "g"]);
});

test("keyLesson gives G major's lesson on the mandolin in G and D, and C's in C and the mandolin's first key", () => {
  const g = keyLesson("G", mandolin);
  assert.deepEqual(g.tunes.map((t) => t.key), ["G", "D"]);
  assert.deepEqual(g.scale.key, majorKey("G"));
  assert.deepEqual(g.scale.bars[0].map((n) => n.pitch!.step), ["g", "a", "b", "c", "d", "e", "f", "g"]);
  assert.deepEqual(keyLesson("C", mandolin).tunes.map((t) => t.key), ["C", "G"]);
});

test("keyLesson's tunes lie inside the instrument's range", () => {
  for (const instrument of [piano, mandolin]) {
    for (const key of [...instrument.keys, "C"]) {
      for (const tune of keyLesson(key, instrument).tunes) {
        for (const note of tune.melody.bars.flat()) {
          const midi = midiNumber(note.pitch!);
          const where = `${instrument.name} ${key}: ${tune.key}`;
          assert.ok(midi >= instrument.range.lowest && midi <= instrument.range.highest, where);
        }
      }
    }
  }
});