// The songs offered after a series: public domain melodies typed by hand in
// the LilyPond subset (music/lilypond.ts), each voice in the printer's
// canonical form, with the parts the student plays under the melody; and a
// song moved into one of an instrument's keys.
import { parsePhrase } from "../music/lilypond";
import { midiNumber, STEP_SEMITONES, type Phrase, type Pitch, type Step } from "../music/phrase";
import type { Instrument } from "../instruments/instrument";
import { majorKey } from "./key";

/** The student's part: the key's root alone, or its root and fifth. */
export type Part = "root" | "root-and-fifth";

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
  /** The parts the student plays, as LilyPond-subset text. */
  parts: Record<Part, string>;
}

/** A song with each voice parsed. */
export interface ParsedSong extends Omit<Song, "melody" | "parts"> {
  melody: Phrase;
  parts: Record<Part, Phrase>;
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
    parts: {
      root: HEAD + "c1 | c1 | c2 c2 | c2 c2 | c4 c4 c4 c4 | c4 c4 c4 c4 | c2 c2 | c1",
      "root-and-fifth": HEAD + "c1 | g1 | c2 g2 | c2 g2 | c4 g4 c4 g4 | c4 g4 c4 g4 | c2 g2 | c1",
    },
  },
];

/** The song with its id, each voice parsed; a RangeError naming an unknown id. */
export function song(id: string): ParsedSong {
  const found = songs.find((s) => s.id === id);
  if (!found) throw new RangeError(`unknown song: "${id}"`);
  return {
    ...found,
    melody: parsePhrase(found.melody),
    parts: { root: parsePhrase(found.parts.root), "root-and-fifth": parsePhrase(found.parts["root-and-fifth"]) },
  };
}

const STEPS: Step[] = ["c", "d", "e", "f", "g", "a", "b"];

/**
 * The song with its id in one of the instrument's keys, with the student's
 * part: every voice moved by the interval from the song's key up to `key`,
 * then by the whole octaves that move it least while all its voices stay in
 * the instrument's range, each pitch spelled on its moved step. A RangeError
 * naming an unknown id, a key the instrument does not offer, or a song no
 * octave of which fits.
 */
export function songIn(id: string, key: string, part: Part, instrument: Instrument): { melody: Phrase; part: Phrase } {
  const written = song(id);
  if (!instrument.keys.includes(key)) {
    throw new RangeError(`"${key}" is not one of ${instrument.name}'s keys: ${instrument.keys.join(", ")}`);
  }
  const from = majorKey(written.key).tonic;
  const to = majorKey(key);
  const steps = mod(STEPS.indexOf(to.tonic.step) - STEPS.indexOf(from.step), 7);
  const semitones = mod(STEP_SEMITONES[to.tonic.step] + to.tonic.alter - STEP_SEMITONES[from.step] - from.alter, 12);

  const voices = [written.melody, written.parts.root, written.parts["root-and-fifth"]];
  const midis = voices.flatMap((v) => v.bars.flat()).flatMap((n) => (n.pitch ? [midiNumber(n.pitch)] : []));
  const low = Math.min(...midis) + semitones;
  const high = Math.max(...midis) + semitones;
  const { lowest, highest } = instrument.range;
  // The octaves at which the song fits, and of them the one nearest the
  // smallest movement: up the interval, or down when that is shorter.
  const fewest = Math.ceil((lowest - low) / 12);
  const most = Math.floor((highest - high) / 12);
  if (fewest > most) throw new RangeError(`"${id}" in ${key} fits no octave of ${instrument.name}'s range`);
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
  return { melody: move(written.melody), part: move(written.parts[part]) };
}

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}
