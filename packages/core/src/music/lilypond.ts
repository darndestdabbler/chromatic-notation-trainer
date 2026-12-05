// The LilyPond subset songs and exercises are written in: absolute pitch
// letters with `is`/`es` and `'`/`,` octave marks, durations with dots (an
// omitted duration repeats the last one), `~` ties, `r` rests, `|` bar checks,
// and `\time` and `\key` before the first note. Bars are closed as their
// durations fill them; a bar check must fall where a bar closes.
//
// The printer writes one canonical form: `\time` then `\key`, every duration
// written out, flats as `es` (`aes`, `ees`), ties attached, and ` | ` between
// bars. So print(parse(s)) is s for a canonical s.
import { add, compare, duration, BASES, type Duration } from "./duration";
import { barLength, noteDuration, type Key, type Note, type Phrase, type Pitch, type Step, type TimeSignature } from "./phrase";

/** Text outside the subset; `token` is the word at fault and `offset` where it starts. */
export class LilyPondError extends Error {
  readonly token: string;
  readonly offset: number;
  constructor(token: string, offset: number, message: string) {
    super(`"${token}" at ${offset}: ${message}`);
    this.name = "LilyPondError";
    this.token = token;
    this.offset = offset;
  }
}

interface Token {
  text: string;
  offset: number;
}

function tokenize(source: string): Token[] {
  return [...source.matchAll(/[|~]|[^\s|~]+/g)].map((m) => ({ text: m[0], offset: m.index }));
}

const PITCH_NAME = /^([a-g])(is|es|s)?$/;
const NOTE = /^([a-g](?:is|es|s)?|r)([',]*)(\d*)(\.*)$/;

/** A pitch name without octave: `c`, `fis`, `bes`, and LilyPond's `as` and `es`. */
function pitchName(token: Token): { step: Step; alter: number } {
  const m = PITCH_NAME.exec(token.text);
  if (!m || (m[2] === "s" && m[1] !== "a" && m[1] !== "e")) {
    throw new LilyPondError(token.text, token.offset, "is not a pitch name");
  }
  return { step: m[1] as Step, alter: m[2] === "is" ? 1 : m[2] ? -1 : 0 };
}

const zero = duration(0, 1);

/** Parses a phrase in the subset; throws LilyPondError naming the first token outside it. */
export function parsePhrase(source: string): Phrase {
  const tokens = tokenize(source);
  let time: TimeSignature = { beats: 4, beatUnit: 4 };
  let key: Key = { tonic: { step: "c", alter: 0 }, mode: "major" };
  const bars: Note[][] = [];
  let bar: Note[] = [];
  let filled: Duration = zero;
  let last = { base: 4, dots: 0 };

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const fail = (message: string): never => {
      throw new LilyPondError(token.text, token.offset, message);
    };
    const argument = (): Token => tokens[++i] ?? fail("is missing its argument");
    const started = bars.length > 0 || bar.length > 0;

    if (token.text === "\\time") {
      if (started) fail("must come before the first note");
      const arg = argument();
      const m = /^(\d+)\/(\d+)$/.exec(arg.text);
      if (!m || Number(m[1]) === 0 || !(BASES as readonly number[]).includes(Number(m[2]))) {
        throw new LilyPondError(arg.text, arg.offset, "is not a time signature");
      }
      time = { beats: Number(m[1]), beatUnit: Number(m[2]) };
    } else if (token.text === "\\key") {
      if (started) fail("must come before the first note");
      const tonic = pitchName(argument());
      const mode = argument();
      if (mode.text !== "\\major" && mode.text !== "\\minor") {
        throw new LilyPondError(mode.text, mode.offset, "is not \\major or \\minor");
      }
      key = { tonic, mode: mode.text === "\\major" ? "major" : "minor" };
    } else if (token.text === "|") {
      if (bar.length > 0) fail(`bar ${bars.length + 1} is short at the bar check`);
    } else if (token.text === "~") {
      const previous = bar.at(-1) ?? bars.at(-1)?.at(-1);
      if (!previous || previous.pitch === null || previous.tie) fail("ties no note");
      previous!.tie = true;
    } else {
      const m = NOTE.exec(token.text);
      if (!m) fail("is not in the subset");
      const [, name, marks, digits, dots] = m!;
      if (name === "r" && marks) fail("a rest takes no octave mark");
      if (/'/.test(marks) && /,/.test(marks)) fail("mixes ' and ,");
      if (digits) {
        if (!(BASES as readonly number[]).includes(Number(digits))) fail("is not a duration of the subset");
        last = { base: Number(digits), dots: dots.length };
      } else if (dots) {
        fail("has dots without a duration");
      }
      const pitch: Pitch | null =
        name === "r"
          ? null
          : {
              ...pitchName({ text: name, offset: token.offset }),
              octave: marks.length * (marks.startsWith(",") ? -1 : 1),
            };
      const note: Note = { pitch, base: last.base, dots: last.dots, tie: false };
      filled = add(filled, noteDuration(note));
      const over = compare(filled, barLength(time));
      if (over > 0) fail(`crosses the bar line of bar ${bars.length + 1}`);
      bar.push(note);
      if (over === 0) {
        bars.push(bar);
        bar = [];
        filled = zero;
      }
    }
  }
  if (bar.length > 0) {
    const end = tokens.at(-1)!;
    throw new LilyPondError(end.text, end.offset, `bar ${bars.length + 1} is short at the end`);
  }
  const dangling = bars.at(-1)?.at(-1);
  if (dangling?.tie) {
    const end = tokens.at(-1)!;
    throw new LilyPondError(end.text, end.offset, "ties the last note to nothing");
  }
  return { time, key, bars };
}

function printPitchName(step: Step, alter: number): string {
  return step + (alter > 0 ? "is" : alter < 0 ? "es" : "");
}

function printNote(note: Note): string {
  const pitch = note.pitch;
  const name = pitch
    ? printPitchName(pitch.step, pitch.alter) + (pitch.octave > 0 ? "'" : ",").repeat(Math.abs(pitch.octave))
    : "r";
  return `${name}${note.base}${".".repeat(note.dots)}${note.tie ? "~" : ""}`;
}

/** The phrase in the subset's canonical form. */
export function printPhrase(phrase: Phrase): string {
  const { time, key } = phrase;
  const head = `\\time ${time.beats}/${time.beatUnit} \\key ${printPitchName(key.tonic.step, key.tonic.alter)} \\${key.mode}`;
  return [head, phrase.bars.map((bar) => bar.map(printNote).join(" ")).join(" | ")].filter(Boolean).join(" ");
}
