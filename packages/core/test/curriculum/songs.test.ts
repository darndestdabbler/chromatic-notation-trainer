import { test } from "node:test";
import assert from "node:assert/strict";
import {
  curriculum,
  majorKey,
  mandolin,
  midiNumber,
  parsePhrase,
  piano,
  printPhrase,
  song,
  songs,
  STEP_SEMITONES,
  type Note,
  type Phrase,
  type Song,
} from "../../src/index.ts";

/** Each voice of a song as written, by name. */
function texts(s: Song): [string, string][] {
  return [["melody", s.melody], ...Object.entries(s.parts)];
}

/** Each voice of a song parsed, by name. */
function voices(id: string): [string, Phrase][] {
  const parsed = song(id);
  return [["melody", parsed.melody], ...Object.entries(parsed.parts)];
}

test("songs holds Frère Jacques after series 3, in C major and 4/4", () => {
  const s = songs.find((x) => x.id === "frere-jacques");
  assert.ok(s);
  assert.equal(s.title, "Frère Jacques");
  assert.equal(s.after, 3);
  assert.equal(s.key, "C");
  assert.equal(s.time, "4/4");
  assert.deepEqual(Object.keys(s.parts), ["root", "root-and-fifth"]);
  assert.match(s.licence, /CC0/);
});

test("every voice parses and prints back as it was written", () => {
  for (const s of songs) {
    for (const [name, text] of texts(s)) {
      assert.equal(printPhrase(parsePhrase(text)), text, `${s.id} ${name}`);
    }
  }
});

test("song gives every voice parsed, in the song's key and time", () => {
  for (const s of songs) {
    for (const [name, phrase] of voices(s.id)) {
      assert.deepEqual(phrase.key, majorKey(s.key), `${s.id} ${name}`);
      assert.equal(`${phrase.time.beats}/${phrase.time.beatUnit}`, s.time, `${s.id} ${name}`);
    }
  }
});

test("all voices of a song have the same bars", () => {
  for (const s of songs) {
    const counts = voices(s.id).map(([, phrase]) => phrase.bars.length);
    assert.ok(counts.every((n) => n === counts[0]), `${s.id}: ${counts.join(", ")}`);
  }
  assert.equal(song("frere-jacques").melody.bars.length, 8);
});

test("song of an unknown id is a RangeError naming it", () => {
  assert.throws(() => song("greensleeves"), { name: "RangeError", message: /greensleeves/ });
});

// The song gate: what every song must be before it is offered.

const RHYTHM_BASES: Record<string, number> = { whole: 1, half: 2, quarter: 4, eighth: 8 };

/** The note values the series up to and including `series` teach. */
function seriesBases(series: number): Set<number> {
  const bases = new Set<number>();
  for (const { id, params } of curriculum.series) {
    if (id > series) continue;
    bases.add(RHYTHM_BASES[params.rhythm]);
    if (params.rhythmType === "quarter-quarter-half") bases.add(4).add(2);
  }
  return bases;
}

function notes(phrase: Phrase): Note[] {
  return phrase.bars.flat();
}

/** Semitones above C of a key's tonic, from 0 to 11. */
function tonicSemitones(key: string): number {
  const { tonic } = majorKey(key);
  return (((STEP_SEMITONES[tonic.step] + tonic.alter) % 12) + 12) % 12;
}

test("song gate: the root part has one pitch and root and fifth two", () => {
  for (const s of songs) {
    const { parts } = song(s.id);
    const pitches = (phrase: Phrase) => new Set(notes(phrase).map((n) => midiNumber(n.pitch!)));
    assert.equal(pitches(parts.root).size, 1, s.id);
    assert.equal(pitches(parts["root-and-fifth"]).size, 2, s.id);
  }
});

test("song gate: the student's parts use only the rhythms of the series so far", () => {
  assert.deepEqual([...seriesBases(3)].sort(), [1, 2, 4]);
  for (const s of songs) {
    const allowed = seriesBases(s.after);
    for (const [name, phrase] of Object.entries(song(s.id).parts)) {
      for (const note of notes(phrase)) {
        assert.ok(note.pitch !== null && note.dots === 0 && !note.tie, `${s.id} ${name}: ${JSON.stringify(note)}`);
        assert.ok(allowed.has(note.base), `${s.id} ${name}: a 1/${note.base} note after series ${s.after}`);
      }
    }
  }
});

test("song gate: the melody uses only what the renderer draws, whole to eighth", () => {
  for (const s of songs) {
    for (const note of notes(song(s.id).melody)) {
      assert.ok(note.pitch !== null && note.dots === 0 && !note.tie, `${s.id}: ${JSON.stringify(note)}`);
      assert.ok([1, 2, 4, 8].includes(note.base), `${s.id}: a 1/${note.base} note`);
    }
  }
});

test("song gate: every voice lies inside the range in each of an instrument's keys", () => {
  for (const s of songs) {
    const midis = voices(s.id).flatMap(([, phrase]) => notes(phrase).map((n) => midiNumber(n.pitch!)));
    const low = Math.min(...midis);
    const high = Math.max(...midis);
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
