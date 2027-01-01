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
import { AbcError, parseAbc } from "../music/abc";
import { midiNumber, type Phrase } from "../music/phrase";
import { inWords, programRefusals } from "../music/programFormat";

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
 * A program file outside what the trainer reads, `line` counting from 1
 * and `instead` what to write.
 * Its music's own faults are the ABC reader's AbcError, its line counted in
 * the whole file too.
 */
export class ProgramError extends Error {
  readonly line: number;
  readonly instead: string;
  constructor(line: number, message: string, instead = "") {
    super(`line ${line}: ${message}`);
    this.name = "ProgramError";
    this.line = line;
    this.instead = instead;
  }
}

function fail(line: number, fault: keyof typeof programRefusals, values?: Record<string, string | number>): never {
  const refusal = programRefusals[fault];
  throw new ProgramError(line, inWords(refusal, values), refusal.instead);
}

const PHASES: Phase[] = ["listen", "your-turn"];
/** A directive's name and its value, before any % comment after it. */
const DIRECTIVE = /^%%([^\s%]+)\s*([^%]*?)\s*(?:%.*)?$/;

function readPasses(line: number, value: string): Phase[] {
  const words = value.split(/[\s,]+/).filter(Boolean);
  const unknown = words.find((w) => !(PHASES as string[]).includes(w));
  if (!words.length) fail(line, "noPass");
  if (unknown !== undefined) fail(line, "unknownPass", { word: unknown });
  return words as Phase[];
}

/** The directive on a line, or null; refuses one the trainer does not know. */
function directive(line: number, text: string): { name: string; value: string } | null {
  const m = DIRECTIVE.exec(text.trim());
  if (!m) return null;
  const [, name, value] = m;
  if (/^program-/.test(name) && name !== "program-title" && name !== "program-passes") {
    fail(line, "programDirective", { name });
  }
  if (/^series/.test(name) && name !== "series") fail(line, "seriesDirective", { name });
  return { name, value };
}

/** The tune on `tune`'s lines, the first of them line `n` of the file; throws its first fault. */
function readTune(tune: string[], n: number, numbers: Map<number, number>, passes: Phase[]): ProgramSeries {
  const value = tune[0].split("%")[0].trim().slice(2).trim();
  if (!/^\d+$/.test(value)) fail(n, "notANumber", { value });
  const number = Number(value);
  if (numbers.has(number)) fail(n, "numberTwice", { number, first: numbers.get(number)! });
  numbers.set(number, n);

  let name: string | null = null;
  let kind: SeriesKind = "score";
  let own: Phase[] | null = null;
  let header = true;
  for (let i = 0; i < tune.length; i++) {
    const [at, t] = [n + i, tune[i]];
    const d = directive(at, t);
    if (d?.name === "program-title") fail(at, "lateTitle");
    if (d?.name === "program-passes") own = readPasses(at, d.value);
    if (d?.name === "series") {
      if (d.value !== "bars" && d.value !== "score") fail(at, "seriesKind", { value: d.value });
      kind = d.value;
    }
    if (header && name === null && /^\s*T:/.test(t)) name = t.trim().slice(2).split("%")[0].trim() || null;
    if (/^\s*K:/.test(t)) header = false;
  }
  if (name === null) fail(n, "noName", { number });

  // Its music, read with the file's line numbers.
  const phrase = parseAbc("\n".repeat(n - 1) + tune.join("\n"));
  if (!phrase.bars.flat().some((note) => note.pitch)) fail(n, "noNotes", { number });
  return { number, name, kind, passes: own ?? passes, phrase };
}

/**
 * Reads a program file with every fault found in it, in the file's order:
 * the first in each tune, and each outside the tunes, a run of lines
 * outside a tune being one. The program holds what could be read.
 */
export function readProgram(source: string): { program: Program; faults: (ProgramError | AbcError)[] } {
  const lines = source.split(/\r?\n/);
  const faults: (ProgramError | AbcError)[] = [];
  const attempt = (read: () => void) => {
    try {
      read();
    } catch (error) {
      if (!(error instanceof ProgramError || error instanceof AbcError)) throw error;
      faults.push(error);
    }
  };
  /** Null until a title, or the fault of having none, is found. */
  let title: string | null = null;
  let passes = (data.practice.passes as Phase[]).slice();
  const series: ProgramSeries[] = [];
  const numbers = new Map<number, number>();
  let tunes = 0;

  for (let row = 0; row < lines.length; ) {
    const n = row + 1;
    const text = lines[row];
    if (!text.trim() || text.trim().startsWith("%")) {
      row++;
      attempt(() => {
        const found = directive(n, text);
        if (found?.name === "program-title") {
          if (tunes) fail(n, "lateTitle");
          title = found.value;
          if (!title) fail(n, "emptyTitle");
        } else if (found?.name === "program-passes") {
          if (tunes) fail(n, "latePasses");
          passes = readPasses(n, found.value);
        } else if (found?.name === "series") {
          fail(n, "seriesOutside");
        } // Another program's directive is passed over, as other ABC programs pass over ours.
      });
    } else if (!/^\s*X:/.test(text)) {
      attempt(() => fail(n, "outsideTune"));
      while (row < lines.length && lines[row].trim() && !/^\s*(X:|%%program-)/.test(lines[row])) row++;
    } else {
      if (title === null) {
        title = "";
        attempt(() => fail(n, "noTitle"));
      }
      // The tune, X: to the next empty line.
      tunes++;
      while (row < lines.length && lines[row].trim()) row++;
      attempt(() => series.push(readTune(lines.slice(n - 1, row), n, numbers, passes)));
    }
  }

  if (title === null) attempt(() => fail(1, "noTitle"));
  if (!tunes) attempt(() => fail(lines.length, "noTune"));
  return { program: { title: title ?? "", passes, series }, faults };
}

/** Reads a program file; throws the first of its faults, a ProgramError or the ABC reader's AbcError, naming its line. */
export function parseProgram(source: string): Program {
  const { program, faults } = readProgram(source);
  if (faults.length) throw faults[0];
  return program;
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
