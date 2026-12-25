// A teacher's program: one ABC file whose tunes are its series, in the
// file's order. What ABC has no field for is a %% directive, which other ABC
// programs ignore, so the file still opens in any ABC editor:
//
//   %%program-title First term        before the first tune: the title
//   %%program-passes listen your-turn  before the first tune: the passes,
//                                      the built-in recipe's where left out;
//                                      inside a tune: that series' own
//   %%series bars                      inside a tune: practised a bar at a
//                                      time; %%series score, or none, two
//                                      bars at a time, as a song is
//
// A tune runs from its X: line to the next empty line, as in ABC 2.1 (2.2):
// X: is the series' number, which its progress is kept by, T: its name, and
// its music is read by music/abc.ts. A % comment may follow any line, a
// directive's included.
import data from "./curriculum.json";
import { barGroups, type BarGroup } from "./curriculum";
import type { PitchRange } from "./generator";
import type { Phase } from "./practice";
import { octaveIn } from "./songs";
import type { Instrument } from "../instruments/instrument";
import { parseAbc } from "../music/abc";
import { midiNumber, type Phrase } from "../music/phrase";

/** How a series is practised: a bar at a time, or two bars at a time as a song is. */
export type SeriesKind = "bars" | "score";

/** One tune of a program. */
export interface ProgramSeries {
  /** Its X:, which its progress is kept by. */
  number: number;
  /** Its T:. */
  name: string;
  kind: SeriesKind;
  /** Its own passes, or the program's. */
  passes: Phase[];
  /** Its music, in its written key and octave. */
  phrase: Phrase;
}

/** A program file read. */
export interface Program {
  title: string;
  passes: Phase[];
  series: ProgramSeries[];
}

/**
 * A program file outside what the trainer reads, `line` counting from 1.
 * Its music's own faults are the ABC reader's AbcError, its line counted in
 * the whole file too.
 */
export class ProgramError extends Error {
  readonly line: number;
  constructor(line: number, message: string) {
    super(`line ${line}: ${message}`);
    this.name = "ProgramError";
    this.line = line;
  }
}

function fail(line: number, message: string): never {
  throw new ProgramError(line, message);
}

const PHASES: Phase[] = ["listen", "your-turn"];
/** A directive's name and its value, before any % comment after it. */
const DIRECTIVE = /^%%([^\s%]+)\s*([^%]*?)\s*(?:%.*)?$/;
const BEFORE_THE_FIRST_TUNE = "goes before the first tune";

function readPasses(line: number, value: string): Phase[] {
  const words = value.split(/[\s,]+/).filter(Boolean);
  const unknown = words.find((w) => !(PHASES as string[]).includes(w));
  if (!words.length || unknown !== undefined) {
    fail(line, `${unknown ? `"${unknown}" is not a pass` : "%%program-passes names no pass"}: write listen, your-turn or both, in the order wanted`);
  }
  return words as Phase[];
}

/** The directive on a line, or null; refuses one the trainer does not know. */
function directive(line: number, text: string): { name: string; value: string } | null {
  const m = DIRECTIVE.exec(text.trim());
  if (!m) return null;
  const [, name, value] = m;
  if (/^program-/.test(name) && name !== "program-title" && name !== "program-passes") {
    fail(line, `%%${name} is not a program directive: write %%program-title or %%program-passes`);
  }
  if (/^series/.test(name) && name !== "series") fail(line, `%%${name} is not a directive: write %%series bars or %%series score`);
  return { name, value };
}

/** Reads a program file; throws ProgramError, or the ABC reader's AbcError, naming the first fault's line. */
export function parseProgram(source: string): Program {
  const lines = source.split(/\r?\n/);
  let title: string | null = null;
  let passes = (data.practice.passes as Phase[]).slice();
  const series: ProgramSeries[] = [];
  const numbers = new Map<number, number>();

  for (let row = 0; row < lines.length; ) {
    const n = row + 1;
    const text = lines[row];
    const found = directive(n, text);
    if (!text.trim() || (text.trim().startsWith("%") && !found)) {
      row++;
      continue;
    }
    if (found?.name === "program-title" || found?.name === "program-passes") {
      if (series.length) fail(n, `%%${found.name} ${BEFORE_THE_FIRST_TUNE}${found.name === "program-passes" ? ", or inside a tune for that series' own" : ""}`);
      if (found.name === "program-title") title = found.value || fail(n, "%%program-title has no title: write the program's name after it");
      else passes = readPasses(n, found.value);
      row++;
      continue;
    }
    if (found) {
      if (found.name === "series") fail(n, "%%series goes inside its tune, after X:");
      row++; // Another program's directive, as other ABC programs ignore ours.
      continue;
    }
    if (!/^\s*X:/.test(text)) fail(n, "is outside a tune: a tune starts with X:, its number, and ends at an empty line");
    if (title === null) fail(n, `the program has no title: write %%program-title and its name ${BEFORE_THE_FIRST_TUNE}`);

    // The tune, X: to the next empty line.
    const start = row;
    while (row < lines.length && lines[row].trim()) row++;
    const tune = lines.slice(start, row);
    const value = text.split("%")[0].trim().slice(2).trim();
    if (!/^\d+$/.test(value)) fail(n, `X:${value} is not a series number: write a whole number, such as X:3`);
    const number = Number(value);
    if (numbers.has(number)) fail(n, `X:${number} is used twice: the first is on line ${numbers.get(number)}, and each series needs its own`);
    numbers.set(number, n);

    let name: string | null = null;
    let kind: SeriesKind = "score";
    let own: Phase[] | null = null;
    let header = true;
    for (let i = 0; i < tune.length; i++) {
      const [at, t] = [start + i + 1, tune[i]];
      const d = directive(at, t);
      if (d?.name === "program-title") fail(at, `%%program-title ${BEFORE_THE_FIRST_TUNE}`);
      if (d?.name === "program-passes") own = readPasses(at, d.value);
      if (d?.name === "series") {
        if (d.value !== "bars" && d.value !== "score") fail(at, `"${d.value}" is not a kind of series: write %%series bars or %%series score`);
        kind = d.value;
      }
      if (header && name === null && /^\s*T:/.test(t)) name = t.trim().slice(2).split("%")[0].trim() || null;
      if (/^\s*K:/.test(t)) header = false;
    }
    if (name === null) fail(n, `the tune X:${number} has no T:, its name: write T: and the series' name before K:`);

    // Its music, read with the file's line numbers.
    const phrase = parseAbc("\n".repeat(start) + tune.join("\n"));
    if (!phrase.bars.flat().some((note) => note.pitch)) fail(n, `the tune X:${number} has no notes`);
    series.push({ number, name, kind, passes: own ?? passes, phrase });
  }

  if (title === null) fail(1, `the program has no title: write %%program-title and its name ${BEFORE_THE_FIRST_TUNE}`);
  if (!series.length) fail(lines.length, "the program has no tune: a tune starts with X:, its number");
  return { title, passes, series };
}

/**
 * A series' run of groups: a bar a group for Bars, two for Score, in its
 * written key, moved by the whole octaves that put it in `range` (the
 * instrument's unless given) and the most of it on `staff`, as songIn
 * chooses them. A RangeError naming the series and the instrument where no
 * octave fits.
 */
export function programGroups(series: ProgramSeries, instrument: Instrument, staff?: PitchRange, range?: PitchRange): BarGroup[] {
  const notes = series.phrase.bars.flat();
  const midis = notes.flatMap((note) => (note.pitch ? [midiNumber(note.pitch)] : []));
  const octave = octaveIn(midis, range ?? instrument.range, staff);
  if (octave === null) {
    const within = range ? `${range.lowest} to ${range.highest} on ${instrument.name}` : `${instrument.name}'s range`;
    throw new RangeError(`series ${series.number}, "${series.name}", fits no octave of ${within}`);
  }
  const phrase = {
    ...series.phrase,
    bars: series.phrase.bars.map((bar) =>
      bar.map((note) => (note.pitch ? { ...note, pitch: { ...note.pitch, octave: note.pitch.octave + octave } } : note)),
    ),
  };
  return barGroups(phrase, series.kind === "bars" ? 1 : 2);
}
