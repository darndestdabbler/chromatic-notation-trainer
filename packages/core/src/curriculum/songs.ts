// The songs offered after a series: public domain melodies typed by hand in
// the LilyPond subset (music/lilypond.ts), each voice in the printer's
// canonical form, with the parts the student plays under the melody; and a
// song moved into one of an instrument's keys.
import { parsePhrase } from "../music/lilypond";
import { midiNumber, STEP_SEMITONES, type Phrase, type Pitch, type Step } from "../music/phrase";
import type { Instrument } from "../instruments/instrument";
import type { PitchRange } from "./generator";
import { majorKey } from "./key";

/**
 * The student's part: the key's root alone, its root and fifth, the roots of
 * I, IV and V under the melody, or the melody itself while the app plays
 * those roots.
 */
export type Part = "root" | "root-and-fifth" | "roots" | "melody";

/** A part written under the melody: every part but the melody. */
export type Accompaniment = Exclude<Part, "melody">;

/** A song as it is written. */
export interface Song {
  id: string;
  title: string;
  source: string;
  licence: string;
  /** The series it is offered after. */
  after: number;
  /** Its key, by tonic: "C". */
  key: string;
  /** Its time signature: "4/4". */
  time: string;
  /** The melody the app plays, as LilyPond-subset text. */
  melody: string;
  /** The parts the student may play, in the order offered, the root first. */
  offers: Part[];
  /** Each accompaniment it offers, as LilyPond-subset text; the melody part plays against the roots. */
  parts: Partial<Record<Accompaniment, string>>;
}

/** A song with each voice parsed. */
export interface ParsedSong extends Omit<Song, "melody" | "parts"> {
  melody: Phrase;
  parts: Partial<Record<Accompaniment, Phrase>>;
}

const HEAD = "\\time 4/4 \\key c \\major ";

/** The songs, in the order they are offered. */
export const songs: Song[] = [
  {
    id: "frere-jacques",
    title: "Frère Jacques",
    source: "Traditional French round; melody as commonly sung, typed for this repository.",
    licence: "Traditional (public domain); this transcription is released CC0 with the repository.",
    after: 3,
    key: "C",
    time: "4/4",
    melody:
      HEAD +
      "c'4 d'4 e'4 c'4 | c'4 d'4 e'4 c'4 | e'4 f'4 g'2 | e'4 f'4 g'2 | " +
      "g'8 a'8 g'8 f'8 e'4 c'4 | g'8 a'8 g'8 f'8 e'4 c'4 | c'4 g4 c'2 | c'4 g4 c'2",
    offers: ["root", "root-and-fifth"],
    parts: {
      root: HEAD + "c1 | c1 | c2 c2 | c2 c2 | c4 c4 c4 c4 | c4 c4 c4 c4 | c2 c2 | c1",
      "root-and-fifth": HEAD + "c1 | g1 | c2 g2 | c2 g2 | c4 g4 c4 g4 | c4 g4 c4 g4 | c2 g2 | c1",
    },
  },
  {
    id: "mary-had-a-little-lamb",
    title: "Mary Had a Little Lamb",
    source: "Traditional American nursery song (Sarah Josepha Hale's words, 1830); melody as commonly sung, typed for this repository.",
    licence: "Traditional (public domain); this transcription is released CC0 with the repository.",
    after: 7,
    key: "C",
    time: "4/4",
    melody:
      HEAD +
      "e'4 d'4 c'4 d'4 | e'4 e'4 e'2 | d'4 d'4 d'2 | e'4 g'4 g'2 | " +
      "e'4 d'4 c'4 d'4 | e'4 e'4 e'4 e'4 | d'4 d'4 e'4 d'4 | c'1",
    offers: ["root", "root-and-fifth", "roots", "melody"],
    parts: {
      root: HEAD + "c1 | c1 | c2 c2 | c1 | c1 | c1 | c2 c2 | c1",
      "root-and-fifth": HEAD + "c2 g2 | c2 g2 | c2 g2 | c2 g2 | c2 g2 | c2 g2 | c2 g2 | c1",
      roots: HEAD + "c1 | c1 | g2 g2 | c1 | c1 | c1 | g2 g2 | c1",
    },
  },
  {
    id: "yankee-doodle",
    title: "Yankee Doodle",
    source: "Traditional American song, eighteenth century; verse and chorus as commonly sung, typed for this repository.",
    licence: "Traditional (public domain); this transcription is released CC0 with the repository.",
    after: 15,
    key: "C",
    time: "4/4",
    melody:
      HEAD +
      "c'8 c'8 d'8 e'8 c'8 e'8 d'4 | c'8 c'8 d'8 e'8 c'4 b4 | c'8 c'8 d'8 e'8 f'8 e'8 d'8 c'8 | b8 g8 a8 b8 c'4 c'4 | " +
      "a8 b8 a8 g8 a8 b8 c'4 | g8 a8 g8 f8 e4 g4 | a8 b8 a8 g8 a8 b8 c'8 a8 | g8 c'8 b8 d'8 c'4 c'4",
    offers: ["root", "root-and-fifth", "roots", "melody"],
    parts: {
      root: HEAD + "c2 c2 | c2 c2 | c2 c2 | c2 c2 | c1 | c2 c2 | c1 | c2 c2",
      "root-and-fifth": HEAD + "c2 g2 | c2 g2 | c2 g2 | g2 c2 | c1 | g2 c2 | c1 | g2 c2",
      roots: HEAD + "c2 g2 | c2 g2 | c2 f2 | g2 c2 | f1 | g2 c2 | f1 | g2 c2",
    },
  },
  {
    id: "ode-to-joy",
    title: "Ode to Joy",
    source: "Ludwig van Beethoven, Symphony No. 9, finale (1824); the theme's first eight bars as commonly sung, typed for this repository.",
    licence: "Public domain (composer died 1827); this transcription is released CC0 with the repository.",
    after: 17,
    key: "C",
    time: "4/4",
    melody:
      HEAD +
      "e'4 e'4 f'4 g'4 | g'4 f'4 e'4 d'4 | c'4 c'4 d'4 e'4 | e'4. d'8 d'2 | " +
      "e'4 e'4 f'4 g'4 | g'4 f'4 e'4 d'4 | c'4 c'4 d'4 e'4 | d'4. c'8 c'2",
    offers: ["root", "root-and-fifth", "roots", "melody"],
    parts: {
      root: HEAD + "c1 | c1 | c1 | c2 c2 | c1 | c1 | c1 | c2 c2",
      "root-and-fifth": HEAD + "c2 g2 | c2 g2 | c2 g2 | c2 g2 | c2 g2 | c2 g2 | c2 g2 | c1",
      roots: HEAD + "c1 | g1 | c1 | c2 g2 | c1 | g1 | c1 | g2 c2",
    },
  },
];

/** The song with its id, each voice parsed; a RangeError naming an unknown id. */
export function song(id: string): ParsedSong {
  const found = written(id);
  return {
    ...found,
    melody: parsePhrase(found.melody),
    parts: Object.fromEntries(Object.entries(found.parts).map(([part, text]) => [part, parsePhrase(text)])),
  };
}

/** The parts the song with its id offers, in order, the root first; a RangeError naming an unknown id. */
export function songParts(id: string): Part[] {
  return [...written(id).offers];
}

function written(id: string): Song {
  const found = songs.find((s) => s.id === id);
  if (!found) throw new RangeError(`unknown song: "${id}"`);
  return found;
}

const STEPS: Step[] = ["c", "d", "e", "f", "g", "a", "b"];

/**
 * The song with its id in one of the instrument's keys, with the student's
 * part: `melody` the app's voice, the song's melody, or for the `melody` part
 * its roots; `part` the student's. Every voice is moved by the interval from
 * the song's key up to `key`, then by the whole octaves that move it least
 * while all the song's voices stay in the instrument's range, or, given
 * `range`, while the student's part alone lies in it, the app's voice heard
 * wherever that puts it; each pitch spelled on its moved step. A RangeError
 * naming an unknown id, a key the instrument does not offer, a part the song
 * does not offer, or the song, key and part where no octave fits.
 */
export function songIn(
  id: string,
  key: string,
  part: Part,
  instrument: Instrument,
  range?: PitchRange,
): { melody: Phrase; part: Phrase } {
  const written = song(id);
  if (!instrument.keys.includes(key)) {
    throw new RangeError(`"${key}" is not one of ${instrument.name}'s keys: ${instrument.keys.join(", ")}`);
  }
  if (!written.offers.includes(part)) {
    throw new RangeError(`"${id}" does not offer the "${part}" part: ${written.offers.join(", ")}`);
  }
  const from = majorKey(written.key).tonic;
  const to = majorKey(key);
  const steps = mod(STEPS.indexOf(to.tonic.step) - STEPS.indexOf(from.step), 7);
  const semitones = mod(STEP_SEMITONES[to.tonic.step] + to.tonic.alter - STEP_SEMITONES[from.step] - from.alter, 12);

  const app = part === "melody" ? written.parts.roots! : written.melody;
  const student = part === "melody" ? written.melody : written.parts[part]!;
  // The voices that must fit: given a range, the student's part alone; else every voice in the instrument's range.
  const voices = range ? [student] : [written.melody, ...Object.values(written.parts)];
  const midis = voices.flatMap((v) => v.bars.flat()).flatMap((n) => (n.pitch ? [midiNumber(n.pitch)] : []));
  const low = Math.min(...midis) + semitones;
  const high = Math.max(...midis) + semitones;
  const { lowest, highest } = range ?? instrument.range;
  // The octaves at which the song fits, and of them the one nearest the
  // smallest movement: up the interval, or down when that is shorter.
  const fewest = Math.ceil((lowest - low) / 12);
  const most = Math.floor((highest - high) / 12);
  if (fewest > most) {
    const within = range ? `${lowest} to ${highest}` : `${instrument.name}'s range`;
    throw new RangeError(`"${id}" in ${key}, its "${part}" part, fits no octave of ${within}`);
  }
  const octave = Math.min(Math.max(semitones > 6 ? -1 : 0, fewest), most);

  const movePitch = (pitch: Pitch): Pitch => {
    const index = STEPS.indexOf(pitch.step) + steps;
    const moved = { step: STEPS[index % 7], alter: 0, octave: pitch.octave + Math.floor(index / 7) + octave };
    return { ...moved, alter: midiNumber(pitch) + semitones + 12 * octave - midiNumber(moved) };
  };
  const move = (phrase: Phrase): Phrase => ({
    ...phrase,
    key: to,
    bars: phrase.bars.map((bar) => bar.map((note) => (note.pitch ? { ...note, pitch: movePitch(note.pitch) } : note))),
  });
  return { melody: move(app), part: move(student) };
}

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}
