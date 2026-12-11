import { test } from "node:test";
import assert from "node:assert/strict";
import {
  curriculum,
  majorKey,
  mandolin,
  midiNumber,
  NOTE_COMB_LOWEST,
  parsePhrase,
  piano,
  printPhrase,
  scalePitches,
  song,
  songIn,
  songParts,
  songs,
  STEP_SEMITONES,
  type ExerciseParams,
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

test("songParts gives Frère Jacques' parts, root and root and fifth, and the later songs' four, in that order", () => {
  assert.deepEqual(songParts("frere-jacques"), ["root", "root-and-fifth"]);
  for (const id of ["mary-had-a-little-lamb", "yankee-doodle", "ode-to-joy"]) {
    assert.deepEqual(songParts(id), ["root", "root-and-fifth", "roots", "melody"], id);
  }
});

test("songParts of an unknown id is a RangeError naming it", () => {
  assert.throws(() => songParts("greensleeves"), { name: "RangeError", message: /greensleeves/ });
});

test("every song offers the root first, has the text of each accompaniment it offers and of no other, and the roots under a melody part", () => {
  for (const s of songs) {
    assert.equal(s.offers[0], "root", s.id);
    assert.equal(new Set(s.offers).size, s.offers.length, s.id);
    assert.deepEqual(
      Object.keys(s.parts).sort(),
      s.offers.filter((p) => p !== "melody").sort(),
      `${s.id}: written parts`,
    );
    if (s.offers.includes("melody")) assert.ok(s.parts.roots, `${s.id}: melody offered without roots`);
  }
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

const RHYTHM_VALUES: Record<string, string> = { whole: "1", half: "2", quarter: "4", eighth: "8" };

/**
 * What each rhythm type teaches besides its series' rhythm, as the
 * generator's patterns of it have: a value ("4." a dotted quarter), "r" a
 * rest, "~" a tie.
 */
const RHYTHM_TYPE_VALUES: Record<ExerciseParams["rhythmType"], string[]> = {
  uniform: [],
  "quarter-quarter-half": ["4", "2"],
  eighths: ["4", "8"],
  rests: ["4", "8", "r"],
  dotted: ["4", "4.", "8"],
  sixteenths: ["4", "8", "8.", "16"],
  syncopated: ["4", "8", "~"],
};

/** What the series up to and including `series` teach. */
function seriesValues(series: number): Set<string> {
  const values = new Set<string>();
  for (const { id, params } of curriculum.series) {
    if (id > series) continue;
    values.add(RHYTHM_VALUES[params.rhythm]);
    for (const value of RHYTHM_TYPE_VALUES[params.rhythmType]) values.add(value);
  }
  return values;
}

/** What a note asks of the student: its value, and a rest or a tie. */
function noteValues(note: Note): string[] {
  return [`${note.base}${".".repeat(note.dots)}`, ...(note.pitch === null ? ["r"] : []), ...(note.tie ? ["~"] : [])];
}

/** The voices the student plays in a song, by name: each accompaniment, and the melody when it is offered. */
function studentVoices(id: string): [string, Phrase][] {
  const parsed = song(id);
  const melody: [string, Phrase][] = parsed.offers.includes("melody") ? [["melody", parsed.melody]] : [];
  return [...Object.entries(parsed.parts), ...melody];
}

function notes(phrase: Phrase): Note[] {
  return phrase.bars.flat();
}

/** Semitones above C of a key's tonic, from 0 to 11. */
function tonicSemitones(key: string): number {
  const { tonic } = majorKey(key);
  return (((STEP_SEMITONES[tonic.step] + tonic.alter) % 12) + 12) % 12;
}

test("song gate: the root part has one pitch, root and fifth two, and the roots at most the roots of I, IV and V", () => {
  for (const s of songs) {
    const { parts } = song(s.id);
    const pitches = (phrase: Phrase) => new Set(notes(phrase).map((n) => midiNumber(n.pitch!)));
    assert.equal(pitches(parts.root!).size, 1, s.id);
    if (parts["root-and-fifth"]) assert.equal(pitches(parts["root-and-fifth"]).size, 2, s.id);
    if (parts.roots) {
      const tonic = tonicSemitones(s.key);
      const allowed = [0, 5, 7].map((degree) => (tonic + degree) % 12);
      const roots = pitches(parts.roots);
      assert.ok(roots.size <= 3, `${s.id}: ${roots.size} roots`);
      for (const midi of roots) assert.ok(allowed.includes(midi % 12), `${s.id}: ${midi} is no root of I, IV or V`);
    }
  }
});

test("song gate: the student's parts use only the note values, dots, rests and ties of the series so far", () => {
  assert.deepEqual([...seriesValues(3)].sort(), ["1", "2", "4"]);
  assert.deepEqual([...seriesValues(15)].sort(), ["1", "2", "4", "8"]);
  assert.deepEqual([...seriesValues(17)].sort(), ["1", "2", "4", "4.", "8", "r"]);
  for (const s of songs) {
    const allowed = seriesValues(s.after);
    for (const [name, phrase] of studentVoices(s.id)) {
      for (const note of notes(phrase)) {
        for (const value of noteValues(note)) {
          assert.ok(allowed.has(value), `${s.id} ${name}: ${value} after series ${s.after}`);
        }
      }
    }
  }
});

test("song gate: the melody is offered only from series 5 on, where a bar has three pitches", () => {
  for (const s of songs.filter((x) => x.offers.includes("melody"))) assert.ok(s.after >= 5, s.id);
});

test("song gate: the melody uses only what the renderer draws, whole to sixteenth, dotted or not", () => {
  for (const s of songs) {
    for (const note of notes(song(s.id).melody)) {
      assert.ok(note.pitch !== null && note.dots <= 1 && !note.tie, `${s.id}: ${JSON.stringify(note)}`);
      assert.ok([1, 2, 4, 8, 16].includes(note.base), `${s.id}: a 1/${note.base} note`);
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

test("songIn moves every song into each of piano's and mandolin's keys, inside the range, with each part it offers", () => {
  for (const s of songs) {
    const written = song(s.id);
    for (const instrument of [piano, mandolin]) {
      const { lowest, highest } = instrument.range;
      for (const key of instrument.keys) {
        const interval = (tonicSemitones(key) - tonicSemitones(s.key) + 12) % 12;
        const spellings = new Set(scalePitches(key, { lowest: 0, highest: 127 }).map((p) => `${p.step}${p.alter}`));
        const shifts = new Set<number>();
        for (const part of songParts(s.id)) {
          const moved = songIn(s.id, key, part, instrument);
          const where = `${s.id} in ${key} on ${instrument.name}, ${part}`;
          const [app, student] =
            part === "melody" ? [written.parts.roots!, written.melody] : [written.melody, written.parts[part]!];
          for (const [name, phrase, from] of [
            ["app", moved.melody, app],
            ["part", moved.part, student],
          ] as const) {
            assert.deepEqual(phrase.key, majorKey(key), `${where} ${name}`);
            assert.deepEqual(phrase.time, from.time, `${where} ${name}`);
            const before = notes(from);
            const after = notes(phrase);
            assert.deepEqual(
              after.map((n) => [n.base, n.dots, n.tie]),
              before.map((n) => [n.base, n.dots, n.tie]),
              `${where} ${name}: rhythm`,
            );
            after.forEach((n, i) => {
              const midi = midiNumber(n.pitch!);
              shifts.add(midi - midiNumber(before[i].pitch!));
              assert.ok(spellings.has(`${n.pitch!.step}${n.pitch!.alter}`), `${where} ${name}: ${JSON.stringify(n.pitch)} not in ${key}`);
              assert.ok(midi >= lowest && midi <= highest, `${where} ${name}: ${midi} outside ${lowest} to ${highest}`);
            });
          }
          if (part === "root" || part === "root-and-fifth") {
            const classes = new Set(notes(moved.part).map((n) => midiNumber(n.pitch!) % 12));
            const root = tonicSemitones(key);
            assert.deepEqual(
              [...classes].sort((a, b) => a - b),
              (part === "root" ? [root] : [root, (root + 7) % 12]).sort((a, b) => a - b),
              `${where}: part pitch classes`,
            );
          }
        }
        assert.equal(shifts.size, 1, `${s.id} in ${key} on ${instrument.name}: one shift, got ${[...shifts].join(", ")}`);
        const [shift] = shifts;
        assert.equal(((shift % 12) + 12) % 12, interval, `${s.id} in ${key} on ${instrument.name}: shift ${shift}`);
      }
    }
  }
});

test("songIn moves the song least: unmoved in its own key when it fits, and as many octaves as the range needs", () => {
  const written = song("frere-jacques");
  const midis = (phrase: Phrase) => notes(phrase).map((n) => midiNumber(n.pitch!));
  const wide = { ...piano, range: { lowest: 0, highest: 127 } };
  const unmoved = songIn("frere-jacques", "C", "root", wide);
  assert.deepEqual(midis(unmoved.melody), midis(written.melody));
  assert.deepEqual(midis(unmoved.part), midis(written.parts.root!));
  // G is a fifth up or a fourth down: the fourth down is the smaller movement.
  const inG = songIn("frere-jacques", "G", "root", wide);
  assert.deepEqual(midis(inG.melody), midis(written.melody).map((m) => m - 5));
  const high = { ...piano, range: { lowest: 96, highest: 117 } };
  const up = songIn("frere-jacques", "C", "root", high);
  assert.deepEqual(midis(up.melody), midis(written.melody).map((m) => m + 48));
  assert.throws(() => songIn("frere-jacques", "C", "root", { ...piano, range: { lowest: 60, highest: 70 } }), {
    name: "RangeError",
    message: /fits no octave/,
  });
});

/** The NoteComb's range, F#3 to B5: NOTE_COMB_LOWEST and the 29 semitones above it. */
const COMB = { lowest: NOTE_COMB_LOWEST, highest: NOTE_COMB_LOWEST + 29 };

test("songIn with F#3 to B5 fits every song in every one of piano's keys and every part it offers, the student's part inside, every voice moved alike", () => {
  assert.deepEqual(COMB, { lowest: 54, highest: 83 });
  for (const s of songs) {
    const written = song(s.id);
    for (const key of piano.keys) {
      const interval = (tonicSemitones(key) - tonicSemitones(s.key) + 12) % 12;
      for (const part of songParts(s.id)) {
        const where = `${s.id} in ${key}, ${part}`;
        const moved = songIn(s.id, key, part, piano, COMB);
        const [app, student] =
          part === "melody" ? [written.parts.roots!, written.melody] : [written.melody, written.parts[part]!];
        notes(moved.part).forEach((n) => {
          const midi = midiNumber(n.pitch!);
          assert.ok(midi >= COMB.lowest && midi <= COMB.highest, `${where}: ${midi} outside F#3 to B5`);
        });
        const shifts = new Set<number>();
        for (const [after, before] of [
          [moved.part, student],
          [moved.melody, app],
        ] as const) {
          const was = notes(before);
          notes(after).forEach((n, i) => shifts.add(midiNumber(n.pitch!) - midiNumber(was[i].pitch!)));
        }
        assert.equal(shifts.size, 1, `${where}: one shift, got ${[...shifts].join(", ")}`);
        const [shift] = shifts;
        assert.equal(((shift % 12) + 12) % 12, interval, `${where}: shift ${shift}`);
      }
    }
  }
});

test("songIn with a range moves the song least while the student's part alone lies in it, the app's voice wherever that puts it", () => {
  const written = song("frere-jacques");
  const midis = (phrase: Phrase) => notes(phrase).map((n) => midiNumber(n.pitch!));
  // The root part is C3 alone; the range from C4 needs it an octave up, the melody with it, above the range.
  const moved = songIn("frere-jacques", "C", "root", piano, { lowest: 60, highest: 64 });
  assert.deepEqual(midis(moved.part), midis(written.parts.root!).map((m) => m + 12));
  assert.deepEqual(midis(moved.melody), midis(written.melody).map((m) => m + 12));
  assert.ok(Math.max(...midis(moved.melody)) > 64);
});

test("songIn of a part spanning more than the range is a RangeError naming the song, the key and the part", () => {
  // Frère Jacques' root and fifth spans C3 to G3, seven semitones: a range of six refuses it.
  assert.throws(() => songIn("frere-jacques", "C", "root-and-fifth", piano, { lowest: 60, highest: 66 }), {
    name: "RangeError",
    message: /"frere-jacques" in C, its "root-and-fifth" part, fits no octave/,
  });
});

test("songIn with no range gives what it gave without one", () => {
  for (const s of songs) {
    for (const instrument of [piano, mandolin]) {
      for (const key of instrument.keys) {
        for (const part of songParts(s.id)) {
          assert.deepEqual(songIn(s.id, key, part, instrument, undefined), songIn(s.id, key, part, instrument));
        }
      }
    }
  }
});

test("songIn spells F major's fourth as b-flat", () => {
  const { melody } = songIn("frere-jacques", "F", "root", piano);
  const pitches = notes(melody).map((n) => n.pitch!);
  assert.ok(pitches.some((p) => p.step === "b" && p.alter === -1));
  assert.ok(!pitches.some((p) => p.alter === 1));
});

test("songIn of a song's melody part gives the roots as the app's voice and the melody as the student's", () => {
  const offering = songs.filter((x) => x.offers.includes("melody"));
  assert.deepEqual(
    offering.map((s) => s.id),
    ["mary-had-a-little-lamb", "yankee-doodle", "ode-to-joy"],
  );
  for (const s of offering) {
    for (const instrument of [piano, mandolin]) {
      for (const key of instrument.keys) {
        const asMelody = songIn(s.id, key, "melody", instrument);
        const asRoots = songIn(s.id, key, "roots", instrument);
        assert.deepEqual(asMelody.melody, asRoots.part, `${s.id} in ${key} on ${instrument.name}: app's voice`);
        assert.deepEqual(asMelody.part, asRoots.melody, `${s.id} in ${key} on ${instrument.name}: student's voice`);
      }
    }
  }
});

test("songIn of a part the song does not offer is a RangeError naming it", () => {
  assert.throws(() => songIn("frere-jacques", "C", "roots", piano), { name: "RangeError", message: /"roots"/ });
  assert.throws(() => songIn("frere-jacques", "C", "melody", piano), { name: "RangeError", message: /"melody"/ });
});

test("songIn of a key the instrument does not offer is a RangeError naming it", () => {
  assert.throws(() => songIn("frere-jacques", "Eb", "root", piano), { name: "RangeError", message: /"Eb"/ });
  assert.throws(() => songIn("frere-jacques", "C", "root", mandolin), { name: "RangeError", message: /"C"/ });
  assert.throws(() => songIn("greensleeves", "C", "root", piano), { name: "RangeError", message: /greensleeves/ });
});
