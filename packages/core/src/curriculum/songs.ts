// The songs offered after a series: public domain melodies typed by hand in
// the LilyPond subset (music/lilypond.ts), each in the printer's canonical
// form, a song being its melody alone; and a song moved into one of an
// instrument's keys and onto the staff.
import { parsePhrase } from "../music/lilypond";
import { midiNumber, STEP_SEMITONES, type Phrase, type Pitch, type Step } from "../music/phrase";
import type { Instrument } from "../instruments/instrument";
import type { PitchRange } from "./generator";
import { majorKey } from "./key";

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
  /** The melody, as LilyPond-subset text. */
  melody: string;
}

/** A song with its melody parsed. */
export interface ParsedSong extends Omit<Song, "melody"> {
  melody: Phrase;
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
  },
];

/** The song with its id, its melody parsed; a RangeError naming an unknown id. */
export function song(id: string): ParsedSong {
  const found = songs.find((s) => s.id === id);
  if (!found) throw new RangeError(`unknown song: "${id}"`);
  return { ...found, melody: parsePhrase(found.melody) };
}

const STEPS: Step[] = ["c", "d", "e", "f", "g", "a", "b"];

/**
 * The melody of the song with its id in one of the instrument's keys, placed
 * on the staff whose outer lines are `staff`'s pitches. It is moved by the
 * interval from the song's key to `key`, up or down whichever is shorter,
 * then by the whole octaves that, of those putting it in `range` (the
 * instrument's range unless given), put the most notes between the staff's
 * outer lines, both included: a tie goes to the fewest octaves moved, then
 * upward, and with no staff the fewest octaves win. Each pitch is spelled on
 * its moved step. A RangeError naming an unknown id, a key the instrument does
 * not offer, or the song and key where no octave fits.
 */
export function songIn(id: string, key: string, instrument: Instrument, staff?: PitchRange, range?: PitchRange): Phrase {
  const written = song(id);
  if (!instrument.keys.includes(key)) {
    throw new RangeError(`"${key}" is not one of ${instrument.name}'s keys: ${instrument.keys.join(", ")}`);
  }
  const from = majorKey(written.key).tonic;
  const to = majorKey(key);
  const steps = mod(STEPS.indexOf(to.tonic.step) - STEPS.indexOf(from.step), 7);
  const semitones = mod(STEP_SEMITONES[to.tonic.step] + to.tonic.alter - STEP_SEMITONES[from.step] - from.alter, 12);
  // Moved up the interval, or down a fifth or less where that is shorter.
  const nearest = semitones > 6 ? -1 : 0;

  const midis = written.melody.bars.flat().flatMap((n) => (n.pitch ? [midiNumber(n.pitch) + semitones] : []));
  const octave = octaveIn(midis, range ?? instrument.range, staff, nearest);
  if (octave === null) {
    const within = range ? `${range.lowest} to ${range.highest}` : `${instrument.name}'s range`;
    throw new RangeError(`"${id}" in ${key} fits no octave of ${within}`);
  }

  const movePitch = (pitch: Pitch): Pitch => {
    const index = STEPS.indexOf(pitch.step) + steps;
    const moved = { step: STEPS[index % 7], alter: 0, octave: pitch.octave + Math.floor(index / 7) + octave };
    return { ...moved, alter: midiNumber(pitch) + semitones + 12 * octave - midiNumber(moved) };
  };
  return {
    ...written.melody,
    key: to,
    bars: written.melody.bars.map((bar) => bar.map((note) => (note.pitch ? { ...note, pitch: movePitch(note.pitch) } : note))),
  };
}

/**
 * The whole octaves to move a melody's pitches (MIDI numbers) by: of those
 * putting every one in `range`, the one putting the most between `staff`'s
 * outer lines, both included; a tie goes to the octave nearest `nearest`
 * (none moved unless given), then upward, and with no staff the nearest wins.
 * Null where no octave puts the melody in the range.
 */
export function octaveIn(midis: number[], range: PitchRange, staff?: PitchRange, nearest = 0): number | null {
  const fewest = Math.ceil((range.lowest - Math.min(...midis)) / 12);
  const most = Math.floor((range.highest - Math.max(...midis)) / 12);
  if (!midis.length || fewest > most) return null;
  const onStaff = (octave: number) =>
    staff ? midis.filter((m) => m + 12 * octave >= staff.lowest && m + 12 * octave <= staff.highest).length : 0;
  let octave = fewest;
  for (let o = fewest + 1; o <= most; o++) {
    const [more, was] = [onStaff(o), onStaff(octave)];
    const [far, wasFar] = [Math.abs(o - nearest), Math.abs(octave - nearest)];
    if (more > was || (more === was && (far < wasFar || (far === wasFar && o > octave)))) octave = o;
  }
  return octave;
}

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}
