// One ABC tune read into the Phrase the LilyPond subset gives
// (music/lilypond.ts), by the ABC standard 2.1
// (https://abcnotation.com/wiki/abc:standard:v2.1). The rules it takes from
// the standard:
//
// - A tune starts with X:, its reference number (3.1.1), and the first K:
//   ends its header (3.1.14). T:, C:, N:, Q: and the other information
//   fields in the header are read and ignored (3).
// - M: is the metre: a fraction, C for 4/4 or C| for 2/2 (3.1.6). A tune
//   with no M: is in free metre, which is refused here: every bar fills the
//   metre.
// - L: is the unit note length; left out, it is a sixteenth where the metre
//   is less than 0.75 and an eighth otherwise, C and C| included (3.1.7).
// - K: is the key: a tonic A-G, then # or b, then major with no mode or maj,
//   minor with m or min, only a mode's first three letters read and their
//   case ignored (3.1.14). Its sharps and flats apply to every note written
//   without an accidental.
// - C to B are the notes from middle C up, c to b the octave above, each ,
//   an octave lower and each ' an octave higher (4.1); ^, _ and = sharpen,
//   flatten and natural a note (4.2), and an accidental holds for the same
//   note in every octave to the end of its bar, the default of
//   %%propagate-accidentals (11.3).
// - A note's length is the unit length times the number after it: 2, 3/2, /2,
//   and / and // for /2 and /4 (4.3). Here it must make one of the core's
//   notes, a whole to a sixteenth with up to two dots.
// - z is a rest (4.5), and - ties a note to the next, across a bar line too
//   (4.11).
// - |, || and |] are bar lines (4.8); here the notes between two fill the
//   metre exactly.
// - Spaces between notes only beam them (4.7), and the notation beams as it
//   beams the built-in music, so they change nothing.
// - % starts a comment to the line's end (2.2.5), and \ at a line's end,
//   before spaces and a comment at most, continues it (6.1.1): music lines
//   join anyway, so it changes nothing.
//
// Anything else the standard has is refused with an AbcError naming the line,
// the column and the text at fault, in words a teacher can act on and with
// what to write instead, both from the format's table (programFormat.ts).
import { add, compare, duration, noteValue, BASES, type Duration } from "./duration";
import { barLength, STEP_SEMITONES, type Key, type Note, type Phrase, type Pitch, type Step, type TimeSignature } from "./phrase";
import { inWords, musicRefusals } from "./programFormat";

/** ABC outside the subset: `line` and `column` count from 1, `text` is what is at fault there, and `instead` what to write. */
export class AbcError extends Error {
  readonly line: number;
  readonly column: number;
  readonly text: string;
  readonly instead: string;
  constructor(line: number, column: number, text: string, message: string, instead = "") {
    super(`line ${line}, column ${column}, "${text}": ${message}`);
    this.name = "AbcError";
    this.line = line;
    this.column = column;
    this.text = text;
    this.instead = instead;
  }
}

type Fault = keyof typeof musicRefusals;

function fail(line: number, column: number, text: string, fault: Fault, values?: Record<string, string | number>): never {
  const refusal = musicRefusals[fault];
  throw new AbcError(line, column, text, inWords(refusal, values), refusal.instead);
}

const FIELD = /^([A-Za-z]):/;
const NOTE = /^(\^\^|__|[\^_=]?)([A-Ga-gxzZ])([,']*)(\d*)(\/*)(\d*)/;
const STEPS: Step[] = ["c", "d", "e", "f", "g", "a", "b"];
const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] };
const zero = duration(0, 1);

const mod = (n: number, m: number) => ((n % m) + m) % m;

/** The line before its `%` comment. */
const uncommented = (line: string) => line.split("%")[0];

function readMetre(value: string): TimeSignature | null {
  if (value === "C") return { beats: 4, beatUnit: 4 };
  if (value === "C|") return { beats: 2, beatUnit: 2 };
  const m = /^(\d+)\/(\d+)$/.exec(value);
  if (!m || Number(m[1]) === 0 || !(BASES as readonly number[]).includes(Number(m[2]))) return null;
  return { beats: Number(m[1]), beatUnit: Number(m[2]) };
}

function readUnit(value: string): Duration | null {
  const m = /^(\d+)\/(\d+)$/.exec(value);
  return m && Number(m[1]) > 0 && Number(m[2]) > 0 ? duration(Number(m[1]), Number(m[2])) : null;
}

/** The key and the alteration its signature gives each step; null for a key outside the subset. */
function readKey(value: string): { key: Key; signature: Record<Step, number> } | null {
  const m = /^([A-G])([#b]?) *([A-Za-z]*)$/.exec(value);
  if (!m) return null;
  const word = m[3].slice(0, 3).toLowerCase();
  const mode = word === "" || word === "maj" ? "major" : word === "m" || word === "min" ? "minor" : null;
  if (!mode) return null;
  const tonic = { step: m[1].toLowerCase() as Step, alter: m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0 };
  const first = STEPS.indexOf(tonic.step);
  const signature = {} as Record<Step, number>;
  SCALES[mode].forEach((interval, i) => {
    const step = STEPS[(first + i) % 7];
    signature[step] = mod(STEP_SEMITONES[tonic.step] + tonic.alter + interval - STEP_SEMITONES[step] + 6, 12) - 6;
  });
  // A signature with a double sharp or flat (G# major's F##) is no key the core spells.
  if (Object.values(signature).some((alter) => Math.abs(alter) > 1)) return null;
  return { key: { tonic, mode }, signature };
}

/** The core's note of this length, as its base and dots; null for a length no single note has. */
function noteOf(length: Duration): { base: number; dots: number } | null {
  for (const base of BASES) {
    for (const dots of [0, 1, 2]) if (compare(noteValue(base, dots), length) === 0) return { base, dots };
  }
  return null;
}

/** The text at fault and which refusal it is, for music outside the subset at the start of `rest`. */
function unsupported(rest: string): [string, Fault] {
  const c = rest[0];
  const through = (close: string) => {
    const end = rest.indexOf(close, 1);
    return end < 0 ? rest.trimEnd() : rest.slice(0, end + 1);
  };
  if (c === "[") {
    if (/^\[[A-Za-z]:/.test(rest)) return [rest.slice(0, 3), "fieldInMusic"];
    if (/^\[\d/.test(rest)) return [rest.slice(0, 2), "ending"];
    if (rest.startsWith("[|")) return ["[|", "barLine"];
    return [through("]"), "chord"];
  }
  if (c === "|" || c === ":") {
    if (/^\|\d/.test(rest)) return [rest.slice(0, 2), "ending"];
    return [/^[|:]+/.exec(rest)![0], "repeat"];
  }
  if (c === "(") {
    if (/^\(\d/.test(rest)) return [rest.slice(0, 2), "tuplet"];
    return [c, "slur"];
  }
  if (c === ")") return [c, "slur"];
  if (c === "{") return [through("}"), "graceNote"];
  if (c === "!" || c === "+") return [through(c), "decoration"];
  if (".~HLMOPSTuv".includes(c)) return [c, "decoration"];
  if (c === '"') return [through('"'), "annotation"];
  if (c === ">" || c === "<") return [c, "brokenRhythm"];
  if (c === "&") return [c, "secondVoice"];
  return [c, "unknown"];
}

/** Reads one ABC tune in the subset; throws AbcError naming the first thing outside it. */
export function parseAbc(source: string): Phrase {
  const lines = source.split(/\r?\n/);
  let time: TimeSignature | null = null;
  let unit: Duration | null = null;
  let keyed: ReturnType<typeof readKey> = null;
  let started = false;
  let row = 0;

  // The header, X: to K:.
  for (; row < lines.length && !keyed; row++) {
    const n = row + 1;
    const line = uncommented(lines[row]).trimEnd();
    if (!line.trim()) continue;
    const field = FIELD.exec(line);
    const at = line.length - line.trimStart().length + 1;
    if (!started && field?.[1] !== "X") fail(n, at, line.trim(), "notATune");
    started = true;
    if (!field) fail(n, at, line.trim(), "musicBeforeKey");
    const value = line.slice(2).trim();
    const column = value ? line.indexOf(value, 2) + 1 : 3;
    if (field[1] === "M") {
      time = readMetre(value) ?? fail(n, column, value, "metre");
    } else if (field[1] === "L") {
      unit = readUnit(value) ?? fail(n, column, value, "unit");
    } else if (field[1] === "K") {
      keyed = readKey(value) ?? fail(n, column, value, "key");
      if (!time) fail(n, 1, line.trim(), "noMetre");
    } else if (field[1] === "V") {
      fail(n, 1, field[0], "secondVoice");
    } else if (field[1] === "w") {
      fail(n, 1, field[0], "lyrics");
    }
  }
  if (!keyed || !time) {
    fail(lines.length, 1, lines.at(-1)!.trim(), "noKey");
  }

  const { key, signature } = keyed;
  unit ??= compare(barLength(time), duration(3, 4)) < 0 ? duration(1, 16) : duration(1, 8);
  const full = barLength(time);
  const metre = `M:${time.beats}/${time.beatUnit}`;
  const bars: Note[][] = [];
  let bar: Note[] = [];
  let filled = zero;
  /** The accidentals written in this bar, by step. */
  let carried = new Map<Step, number>();
  /** The last note or tie read: where a fault at the end is named. */
  let last = { line: row, column: 1, text: "" };
  const short = (line: number, column: number, text: string) =>
    fail(line, column, text, bars.length === 0 ? "pickup" : "shortBar", { bar: bars.length + 1, metre });

  // The body.
  for (; row < lines.length; row++) {
    const n = row + 1;
    const line = lines[row];
    const field = FIELD.exec(line);
    if (field) {
      if (field[1] === "w") fail(n, 1, field[0], "lyrics");
      if (field[1] === "V") fail(n, 1, field[0], "secondVoice");
      fail(n, 1, field[0], "fieldInMusic");
    }
    let p = 0;
    while (p < line.length) {
      const rest = line.slice(p);
      const column = p + 1;
      const c = rest[0];
      if (/\s/.test(c)) {
        p++;
      } else if (c === "%") {
        break;
      } else if (c === "\\") {
        if (uncommented(rest.slice(1)).trim()) fail(n, column, c, "continuation");
        break;
      } else if (c === "-") {
        const previous = bar.at(-1) ?? bars.at(-1)?.at(-1);
        if (!previous || !previous.pitch || previous.tie) fail(n, column, c, "tieFromNothing");
        previous.tie = true;
        last = { line: n, column, text: c };
        p++;
      } else if (/^\|(?![:\d])/.test(rest)) {
        const text = /^\|[|\]]?/.exec(rest)![0];
        if (bar.length > 0) {
          if (compare(filled, full) < 0) short(n, column, text);
          bars.push(bar);
          bar = [];
          filled = zero;
        }
        carried = new Map();
        p += text.length;
      } else if (NOTE.test(rest)) {
        const [text, accidental, letter, marks, times, slashes, over] = NOTE.exec(rest)!;
        const refuse = (fault: Fault, values?: Record<string, string | number>) => fail(n, column, text, fault, values);
        if (accidental.length === 2) refuse("doubleAccidental", { accidentals: accidental === "^^" ? "sharps" : "flats" });
        if (letter === "x") refuse("invisibleRest");
        if (letter === "Z") refuse("wholeBarRest");
        if (letter === "z" && (accidental || marks)) refuse("markedRest");
        if ((slashes.length > 1 && over) || Number(times || 1) === 0 || Number(over || 1) === 0) {
          refuse("notALength");
        }
        const length = duration(
          unit.num * (times ? Number(times) : 1),
          unit.den * (over ? Number(over) : 2 ** slashes.length),
        );
        const value = noteOf(length) ?? refuse("noSingleNote");
        let pitch: Pitch | null = null;
        if (letter !== "z") {
          const step = letter.toLowerCase() as Step;
          if (accidental) carried.set(step, accidental === "^" ? 1 : accidental === "_" ? -1 : 0);
          const octave = (letter === step ? 2 : 1) + (marks.match(/'/g)?.length ?? 0) - (marks.match(/,/g)?.length ?? 0);
          pitch = { step, alter: carried.get(step) ?? signature[step], octave };
        }
        filled = add(filled, length);
        if (compare(filled, full) > 0) refuse("longBar", { bar: bars.length + 1, metre });
        bar.push({ pitch, base: value.base, dots: value.dots, tie: false });
        last = { line: n, column, text };
        p += text.length;
      } else {
        const [text, fault] = unsupported(rest);
        fail(n, column, text, fault);
      }
    }
  }
  if (bar.length > 0) {
    if (compare(filled, full) < 0) short(last.line, last.column, last.text);
    bars.push(bar);
  }
  if (bars.at(-1)?.at(-1)?.tie) fail(last.line, last.column, last.text, "tieToNothing");
  return { time, key, bars };
}
