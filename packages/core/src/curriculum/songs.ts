// The songs offered after a series: public domain melodies typed by hand in
// the LilyPond subset (music/lilypond.ts), each voice in the printer's
// canonical form, with the parts the student plays under the melody.
import { parsePhrase } from "../music/lilypond";
import type { Phrase } from "../music/phrase";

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
