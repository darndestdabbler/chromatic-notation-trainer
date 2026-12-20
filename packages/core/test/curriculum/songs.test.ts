import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  loadNotation,
  majorKey,
  mandolin,
  midiNumber,
  NOTE_COMB_LOWEST,
  octaveIn,
  parsePhrase,
  piano,
  printPhrase,
  scalePitches,
  song,
  songIn,
  songs,
  staffSpan,
  STEP_SEMITONES,
  type Note,
  type Phrase,
} from "../../src/index.ts";

test("songs holds Frère Jacques after series 3, in C major and 4/4", () => {
  const s = songs.find((x) => x.id === "frere-jacques");
  assert.ok(s);
  assert.equal(s.title, "Frère Jacques");
  assert.equal(s.after, 3);
  assert.equal(s.key, "C");
  assert.equal(s.time, "4/4");
  assert.match(s.licence, /CC0/);
});

test("songs holds Mary Had a Little Lamb after series 7, Yankee Doodle after 15 and Ode to Joy after 17, in C major and 4/4", () => {
  for (const [id, title, after] of [
    ["mary-had-a-little-lamb", "Mary Had a Little Lamb", 7],
    ["yankee-doodle", "Yankee Doodle", 15],
    ["ode-to-joy", "Ode to Joy", 17],
  ] as const) {
    const s = songs.find((x) => x.id === id);
    assert.ok(s, id);
    assert.equal(s.title, title);
    assert.equal(s.after, after);
    assert.equal(s.key, "C");
    assert.equal(s.time, "4/4");
    assert.ok(s.source, id);
    assert.match(s.licence, /CC0/);
  }
  assert.deepEqual(
    songs.map((s) => s.after),
    [3, 7, 15, 17],
  );
});

test("a song is its melody alone", () => {
  for (const s of songs) {
    assert.deepEqual(Object.keys(s).sort(), ["after", "id", "key", "licence", "melody", "source", "time", "title"], s.id);
  }
});

test("every melody parses and prints back as it was written", () => {
  for (const s of songs) assert.equal(printPhrase(parsePhrase(s.melody)), s.melody, s.id);
});

test("song gives the melody parsed, in the song's key and time", () => {
  for (const s of songs) {
    const { melody } = song(s.id);
    assert.deepEqual(melody.key, majorKey(s.key), s.id);
    assert.equal(`${melody.time.beats}/${melody.time.beatUnit}`, s.time, s.id);
  }
  assert.equal(song("frere-jacques").melody.bars.length, 8);
});

test("song of an unknown id is a RangeError naming it", () => {
  assert.throws(() => song("greensleeves"), { name: "RangeError", message: /greensleeves/ });
});

// The song gate: what every song must be before it is offered.

function notes(phrase: Phrase): Note[] {
  return phrase.bars.flat();
}

const midis = (phrase: Phrase) => notes(phrase).map((n) => midiNumber(n.pitch!));

/** Semitones above C of a key's tonic, from 0 to 11. */
function tonicSemitones(key: string): number {
  const { tonic } = majorKey(key);
  return (((STEP_SEMITONES[tonic.step] + tonic.alter) % 12) + 12) % 12;
}

test("song gate: the melody uses only what the renderer draws, whole to sixteenth, dotted or not", () => {
  for (const s of songs) {
    for (const note of notes(song(s.id).melody)) {
      assert.ok(note.pitch !== null && note.dots <= 1 && !note.tie, `${s.id}: ${JSON.stringify(note)}`);
      assert.ok([1, 2, 4, 8, 16].includes(note.base), `${s.id}: a 1/${note.base} note`);
    }
  }
});

test("song gate: the melody lies inside the range in each of an instrument's keys", () => {
  for (const s of songs) {
    const written = midis(song(s.id).melody);
    const low = Math.min(...written);
    const high = Math.max(...written);
    for (const instrument of [piano, mandolin]) {
      const { lowest, highest } = instrument.range;
      for (const key of instrument.keys) {
        const interval = (tonicSemitones(key) - tonicSemitones(s.key) + 12) % 12;
        const fits = [-36, -24, -12, 0, 12, 24, 36].some(
          (octave) => low + interval + octave >= lowest && high + interval + octave <= highest,
        );
        assert.ok(fits, `${s.id} in ${key} on ${instrument.name}: ${low} to ${high} moved ${interval} fits no octave of ${lowest} to ${highest}`);
      }
    }
  }
});

test("songIn moves every song's melody into each of piano's and mandolin's keys, inside the range, its rhythm kept, each pitch spelled in the key", () => {
  for (const s of songs) {
    const before = notes(song(s.id).melody);
    for (const instrument of [piano, mandolin]) {
      const { lowest, highest } = instrument.range;
      for (const key of instrument.keys) {
        const where = `${s.id} in ${key} on ${instrument.name}`;
        const interval = (tonicSemitones(key) - tonicSemitones(s.key) + 12) % 12;
        const spellings = new Set(scalePitches(key, { lowest: 0, highest: 127 }).map((p) => `${p.step}${p.alter}`));
        const moved = songIn(s.id, key, instrument);
        assert.deepEqual(moved.key, majorKey(key), where);
        assert.deepEqual(moved.time, song(s.id).melody.time, where);
        const after = notes(moved);
        assert.deepEqual(
          after.map((n) => [n.base, n.dots, n.tie]),
          before.map((n) => [n.base, n.dots, n.tie]),
          `${where}: rhythm`,
        );
        const shifts = new Set(after.map((n, i) => midiNumber(n.pitch!) - midiNumber(before[i].pitch!)));
        assert.equal(shifts.size, 1, `${where}: one shift, got ${[...shifts].join(", ")}`);
        assert.equal((([...shifts][0] % 12) + 12) % 12, interval, `${where}: shift`);
        for (const n of after) {
          const midi = midiNumber(n.pitch!);
          assert.ok(spellings.has(`${n.pitch!.step}${n.pitch!.alter}`), `${where}: ${JSON.stringify(n.pitch)} not in ${key}`);
          assert.ok(midi >= lowest && midi <= highest, `${where}: ${midi} outside ${lowest} to ${highest}`);
        }
      }
    }
  }
});

test("songIn with no staff moves the melody least: unmoved in its own key when it fits, and as many octaves as the range needs", () => {
  const written = midis(song("frere-jacques").melody);
  const wide = { ...piano, range: { lowest: 0, highest: 127 } };
  assert.deepEqual(midis(songIn("frere-jacques", "C", wide)), written);
  // G is a fifth up or a fourth down: the fourth down is the smaller movement.
  assert.deepEqual(midis(songIn("frere-jacques", "G", wide)), written.map((m) => m - 5));
  const high = { ...piano, range: { lowest: 96, highest: 117 } };
  assert.deepEqual(midis(songIn("frere-jacques", "C", high)), written.map((m) => m + 48));
  // A staff no octave reaches: the fewest octaves moved, as with none.
  assert.deepEqual(songIn("frere-jacques", "G", wide, { lowest: 0, highest: 1 }), songIn("frere-jacques", "G", wide));
  // A staff every octave reaches whole: the fewest octaves moved.
  assert.deepEqual(midis(songIn("frere-jacques", "C", wide, { lowest: 0, highest: 127 })), written);
});

/** The NoteComb's range, F#3 to B5: NOTE_COMB_LOWEST and the 29 semitones above it. */
const COMB = { lowest: NOTE_COMB_LOWEST, highest: NOTE_COMB_LOWEST + 29 };

const PACKS = ["kite-4-369", "oval-4-369", "oval-3-3579", "oval-3-48"];
/** Each bundled pack's staff span, by id. */
const SPANS = PACKS.map((id) => ({
  id,
  span: staffSpan(
    loadNotation(JSON.parse(readFileSync(join(import.meta.dirname, "..", "..", "fixtures", "packs", id, `${id}-config.json`), "utf8"))),
  ),
}));

const onStaff = (pitches: number[], staff: { lowest: number; highest: number }) =>
  pitches.filter((m) => m >= staff.lowest && m <= staff.highest).length;

test("songIn puts as many of the melody's notes on each pack's staff as any octave in range gives, with F#3 to B5 and with the piano's range", () => {
  assert.deepEqual(COMB, { lowest: 54, highest: 83 });
  for (const s of songs) {
    for (const key of piano.keys) {
      for (const range of [COMB, piano.range]) {
        for (const { id, span } of SPANS) {
          const where = `${s.id} in ${key}, ${range.lowest} to ${range.highest}, ${id}`;
          const moved = midis(songIn(s.id, key, piano, span, range === COMB ? COMB : undefined));
          assert.ok(Math.min(...moved) >= range.lowest && Math.max(...moved) <= range.highest, `${where}: out of range`);
          const best = onStaff(moved, span);
          for (const octave of [-36, -24, -12, 12, 24, 36]) {
            const other = moved.map((m) => m + octave);
            if (Math.min(...other) < range.lowest || Math.max(...other) > range.highest) continue;
            assert.ok(onStaff(other, span) <= best, `${where}: ${octave} more puts ${onStaff(other, span)} on, not ${best}`);
          }
        }
      }
    }
  }
});

test("songIn with Touch puts Mary Had a Little Lamb wholly on every pack's staff, in each of the piano's keys", () => {
  for (const key of piano.keys) {
    for (const { id, span } of SPANS) {
      const moved = midis(songIn("mary-had-a-little-lamb", key, piano, span, COMB));
      assert.equal(onStaff(moved, span), moved.length, `${key}, ${id}: ${moved.join(" ")} on ${span.lowest} to ${span.highest}`);
    }
  }
});

test("songIn of a melody wider than the range is a RangeError naming the song and the key", () => {
  // Frère Jacques spans G3 to A4, fourteen semitones: a range of six refuses it.
  assert.throws(() => songIn("frere-jacques", "C", piano, SPANS[0].span, { lowest: 60, highest: 66 }), {
    name: "RangeError",
    message: /"frere-jacques" in C fits no octave/,
  });
  assert.throws(() => songIn("frere-jacques", "C", { ...piano, range: { lowest: 60, highest: 70 } }), {
    name: "RangeError",
    message: /"frere-jacques" in C fits no octave/,
  });
});

test("songIn with no range gives what it gave with the instrument's", () => {
  for (const s of songs) {
    for (const instrument of [piano, mandolin]) {
      for (const key of instrument.keys) {
        for (const { span } of SPANS) {
          assert.deepEqual(songIn(s.id, key, instrument, span), songIn(s.id, key, instrument, span, instrument.range));
        }
      }
    }
  }
});

test("octaveIn gives the fewest octaves into the range with no staff, from `nearest` when given", () => {
  // C4 to G4.
  const melody = [60, 64, 67];
  assert.equal(octaveIn(melody, { lowest: 0, highest: 127 }), 0);
  assert.equal(octaveIn(melody, { lowest: 0, highest: 127 }, undefined, -1), -1);
  assert.equal(octaveIn(melody, { lowest: 72, highest: 84 }), 1);
  assert.equal(octaveIn(melody, { lowest: 36, highest: 55 }), -1);
});

test("octaveIn gives the octave in range putting the most notes on the staff, a tie to the fewest moved, then upward", () => {
  const melody = [60, 64, 67];
  const range = { lowest: 36, highest: 96 };
  assert.equal(octaveIn(melody, range, { lowest: 72, highest: 80 }), 1);
  assert.equal(octaveIn(melody, range, { lowest: 40, highest: 44 }), -2);
  // C4 and C5 put one note on middle C at no octave and at one down: the one nearest `nearest` wins.
  assert.equal(octaveIn([60, 72], range, { lowest: 60, highest: 60 }), 0);
  assert.equal(octaveIn([60, 72], range, { lowest: 60, highest: 60 }, -1), -1);
  // C4 and C6 put one on at no octave and at two down, each one from -1: upward wins.
  assert.equal(octaveIn([60, 84], { lowest: 0, highest: 127 }, { lowest: 60, highest: 60 }, -1), 0);
});

test("octaveIn is null where no octave puts every note in the range, and for no notes", () => {
  assert.equal(octaveIn([60, 75], { lowest: 60, highest: 70 }), null);
  assert.equal(octaveIn([], { lowest: 0, highest: 127 }), null);
});

test("songIn spells F major's fourth as b-flat", () => {
  const pitches = notes(songIn("frere-jacques", "F", piano)).map((n) => n.pitch!);
  assert.ok(pitches.some((p) => p.step === "b" && p.alter === -1));
  assert.ok(!pitches.some((p) => p.alter === 1));
});

test("songIn of a key the instrument does not offer, or of an unknown song, is a RangeError naming it", () => {
  assert.throws(() => songIn("frere-jacques", "Eb", piano), { name: "RangeError", message: /"Eb"/ });
  assert.throws(() => songIn("frere-jacques", "C", mandolin), { name: "RangeError", message: /"C"/ });
  assert.throws(() => songIn("greensleeves", "C", piano), { name: "RangeError", message: /greensleeves/ });
});
