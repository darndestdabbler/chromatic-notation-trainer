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
// the column and the text at fault, in words a teacher can act on.
import { add, compare, duration, noteValue, BASES, type Duration } from "./duration";
import { barLength, STEP_SEMITONES, type Key, type Note, type Phrase, type Pitch, type Step, type TimeSignature } from "./phrase";

/** ABC outside the subset: `line` and `column` count from 1, and `text` is what is at fault there. */
export class AbcError extends Error {
  readonly line: number;
  readonly column: number;
  readonly text: string;
  constructor(line: number, column: number, text: string, message: string) {
    super(`line ${line}, column ${column}, "${text}": ${message}`);
    this.name = "AbcError";
    this.line = line;
    this.column = column;
    this.text = text;
  }
}

function fail(line: number, column: number, text: string, message: string): never {
  throw new AbcError(line, column, text, message);
}

const FIELD = /^([A-Za-z]):/;
const NOTE = /^(\^\^|__|[\^_=]?)([A-Ga-gxzZ])([,']*)(\d*)(\/*)(\d*)/;
const STEPS: Step[] = ["c", "d", "e", "f", "g", "a", "b"];
const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] };
const IN_THE_HEADER = "is not supported inside the music yet: header fields go before K:";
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

/** The text at fault and the words for it, for music outside the subset at the start of `rest`. */
function unsupported(rest: string): [string, string] {
  const c = rest[0];
  const through = (close: string) => {
    const end = rest.indexOf(close, 1);
    return end < 0 ? rest.trimEnd() : rest.slice(0, end + 1);
  };
  if (c === "[") {
    if (/^\[[A-Za-z]:/.test(rest)) return [rest.slice(0, 3), `a field ${IN_THE_HEADER}`];
    if (/^\[\d/.test(rest)) return [rest.slice(0, 2), "endings are not supported yet: write the music out"];
    if (rest.startsWith("[|")) return ["[|", "is not a bar line this reader knows: write |, || or |]"];
    return [through("]"), "chords are not supported yet"];
  }
  if (c === "|" || c === ":") {
    if (/^\|\d/.test(rest)) return [rest.slice(0, 2), "endings are not supported yet: write the music out"];
    return [/^[|:]+/.exec(rest)![0], "repeats are not supported yet: write the music out"];
  }
  if (c === "(") {
    if (/^\(\d/.test(rest)) return [rest.slice(0, 2), "tuplets are not supported yet"];
    return [c, "slurs are not supported yet"];
  }
  if (c === ")") return [c, "slurs are not supported yet"];
  if (c === "{") return [through("}"), "grace notes are not supported yet"];
  if (c === "!" || c === "+") return [through(c), "decorations are not supported yet"];
  if (".~HLMOPSTuv".includes(c)) return [c, "decorations are not supported yet"];
  if (c === '"') return [through('"'), "chord symbols and annotations are not supported yet"];
  if (c === ">" || c === "<") return [c, "broken rhythm is not supported yet: write each note's length, such as C3/2 D/"];
  if (c === "&") return [c, "a second voice is not supported yet"];
  return [c, "is not ABC this reader knows"];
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
    if (!started && field?.[1] !== "X") fail(n, at, line.trim(), "a tune starts with X:, its reference number");
    started = true;
    if (!field) fail(n, at, line.trim(), "is music before K:, the key, which ends the header");
    const value = line.slice(2).trim();
    const column = value ? line.indexOf(value, 2) + 1 : 3;
    if (field[1] === "M") {
      time =
        readMetre(value) ?? fail(n, column, value, "is not a metre this reader knows: write a fraction such as 3/4, or C or C|");
    } else if (field[1] === "L") {
      unit = readUnit(value) ?? fail(n, column, value, "is not a note length: write one such as 1/8");
    } else if (field[1] === "K") {
      keyed =
        readKey(value) ??
        fail(n, column, value, "is not a key this reader knows: write a major or minor key by its tonic, such as G, Bb or F#m");
      if (!time) fail(n, 1, line.trim(), "comes before any M: field: give the metre, such as M:4/4, before the key");
    } else if (field[1] === "V") {
      fail(n, 1, field[0], "a second voice is not supported yet");
    } else if (field[1] === "w") {
      fail(n, 1, field[0], "lyrics are not supported yet");
    }
  }
  if (!keyed || !time) {
    fail(lines.length, 1, lines.at(-1)!.trim(), "the tune has no K: field: the key ends the header, and the music follows it");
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
  const short = () => `bar ${bars.length + 1} is too short for ${metre}${bars.length === 0 ? "; a pickup bar is not supported yet" : ""}`;

  // The body.
  for (; row < lines.length; row++) {
    const n = row + 1;
    const line = lines[row];
    const field = FIELD.exec(line);
    if (field) {
      if (field[1] === "w") fail(n, 1, field[0], "lyrics are not supported yet");
      if (field[1] === "V") fail(n, 1, field[0], "a second voice is not supported yet");
      fail(n, 1, field[0], `a field ${IN_THE_HEADER}`);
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
        if (uncommented(rest.slice(1)).trim()) fail(n, column, c, "continues a line only at the line's end");
        break;
      } else if (c === "-") {
        const previous = bar.at(-1) ?? bars.at(-1)?.at(-1);
        if (!previous || !previous.pitch || previous.tie) fail(n, column, c, "ties no note: write - straight after the note it ties");
        previous.tie = true;
        last = { line: n, column, text: c };
        p++;
      } else if (/^\|(?![:\d])/.test(rest)) {
        const text = /^\|[|\]]?/.exec(rest)![0];
        if (bar.length > 0) {
          if (compare(filled, full) < 0) fail(n, column, text, short());
          bars.push(bar);
          bar = [];
          filled = zero;
        }
        carried = new Map();
        p += text.length;
      } else if (NOTE.test(rest)) {
        const [text, accidental, letter, marks, times, slashes, over] = NOTE.exec(rest)!;
        const refuse = (message: string) => fail(n, column, text, message);
        if (accidental.length === 2) refuse(`double ${accidental === "^^" ? "sharps" : "flats"} are not supported yet`);
        if (letter === "x") refuse("invisible rests are not supported yet: write z");
        if (letter === "Z") refuse("rests of whole bars are not supported yet: write z for each bar");
        if (letter === "z" && (accidental || marks)) refuse("a rest takes no accidental or octave mark");
        if ((slashes.length > 1 && over) || Number(times || 1) === 0 || Number(over || 1) === 0) {
          refuse("is not a note length: write one such as C2, C/2 or C3/2");
        }
        const length = duration(
          unit.num * (times ? Number(times) : 1),
          unit.den * (over ? Number(over) : 2 ** slashes.length),
        );
        const value = noteOf(length) ?? refuse("is no single note from a whole to a sixteenth: write it as tied notes");
        let pitch: Pitch | null = null;
        if (letter !== "z") {
          const step = letter.toLowerCase() as Step;
          if (accidental) carried.set(step, accidental === "^" ? 1 : accidental === "_" ? -1 : 0);
          const octave = (letter === step ? 2 : 1) + (marks.match(/'/g)?.length ?? 0) - (marks.match(/,/g)?.length ?? 0);
          pitch = { step, alter: carried.get(step) ?? signature[step], octave };
        }
        filled = add(filled, length);
        if (compare(filled, full) > 0) refuse(`bar ${bars.length + 1} is too long for ${metre}`);
        bar.push({ pitch, base: value.base, dots: value.dots, tie: false });
        last = { line: n, column, text };
        p += text.length;
      } else {
        const [text, message] = unsupported(rest);
        fail(n, column, text, message);
      }
    }
  }
  if (bar.length > 0) {
    if (compare(filled, full) < 0) fail(last.line, last.column, last.text, short());
    bars.push(bar);
  }
  if (bars.at(-1)?.at(-1)?.tie) fail(last.line, last.column, last.text, "ties the last note to nothing");
  return { time, key, bars };
}
