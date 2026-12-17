// An instrument, read from its JSON file, and the fingering picture for a
// written pitch on it. Pitches are written MIDI numbers (60 is middle C); a
// transposition is the semitones from written to sounding pitch.
import type { PitchRange } from "../curriculum/generator";
import { fretboardSvg } from "./fretboard";
import { holesSvg, isFingering, type Fingering } from "./holes";
import { keyboardSvg } from "./keyboard";
import mandolinJson from "./mandolin.json";
import pianoJson from "./piano.json";
import recorderJson from "./sopranoRecorder.json";
import ukuleleJson from "./ukulele.json";

/** The fingering templates this core draws. */
export type Template = Instrument["template"];

/** An instrument's JSON file, validated: a keyboard, a fretboard with its strings and frets, or holes with a fingering for each note. */
export type Instrument =
  | (InstrumentFields & { template: "keyboard" })
  | (InstrumentFields & {
      template: "holes";
      /** Each written pitch of the range, as a MIDI number, and its fingering; no pitch outside the range. */
      fingerings: Record<number, Fingering>;
    })
  | (InstrumentFields & {
      template: "fretboard";
      /**
       * The open strings, written, in the strings' order: a string is its index, the first drawn at the bottom.
       * They need not rise: the ukulele's first string, G4, is above its second, C4.
       */
      tuning: number[];
      /** The frets drawn, and the highest a note is stopped at. */
      frets: number;
    });

/** What every instrument's file gives. */
interface InstrumentFields {
  id: string;
  name: string;
  /** Semitones added to the written pitch to get the sounding pitch. */
  transposition: number;
  /** Where the first exercises sit, written. */
  start: PitchRange;
  /** The written pitches the instrument plays, both ends included. */
  range: PitchRange;
  /** The three beginner concert keys, by tonic: "C", "Bb", "F#". */
  keys: string[];
}

/** An instrument file that is not an Instrument, or a pitch it cannot play; `field` names why. */
export class InstrumentError extends Error {
  readonly field: string;
  constructor(field: string, message: string) {
    super(`${field}: ${message}`);
    this.name = "InstrumentError";
    this.field = field;
  }
}

const TEMPLATES: Template[] = ["keyboard", "fretboard", "holes"];
const TONIC = /^[A-G](#|b)?$/;

type Json = Record<string, unknown>;

/**
 * The instrument a parsed JSON file describes. Throws an InstrumentError
 * naming the first field that is missing, of the wrong type or unsupported.
 */
export function loadInstrument(json: unknown): Instrument {
  const root = object(json, "instrument");
  const template = string(root.template, "template");
  if (!TEMPLATES.includes(template as Template)) {
    throw new InstrumentError("template", `is not supported: "${template}"`);
  }
  const range = pitchRange(root.range, "range");
  const start = pitchRange(root.start, "start");
  if (start.lowest < range.lowest || start.highest > range.highest) {
    throw new InstrumentError("start", "must lie inside range");
  }
  if (!Array.isArray(root.keys)) {
    throw new InstrumentError("keys", root.keys === undefined ? "is missing" : "must be an array");
  }
  if (root.keys.length !== 3) throw new InstrumentError("keys", "must name three keys");
  const keys = root.keys.map((key, i) => {
    const tonic = string(key, `keys[${i}]`);
    if (!TONIC.test(tonic)) throw new InstrumentError(`keys[${i}]`, `is not a tonic: "${tonic}"`);
    return tonic;
  });
  const fields: InstrumentFields = {
    id: string(root.id, "id"),
    name: string(root.name, "name"),
    transposition: integer(root.transposition, "transposition"),
    start,
    range,
    keys,
  };
  if (template === "keyboard") return { ...fields, template };
  if (template === "holes") return { ...fields, template, fingerings: fingerings(root.fingerings, range) };

  if (!Array.isArray(root.tuning) || root.tuning.length === 0) {
    throw new InstrumentError("tuning", root.tuning === undefined ? "is missing" : "must be an array of strings");
  }
  const tuning = root.tuning.map((open, i) => integer(open, `tuning[${i}]`));
  const frets = integer(root.frets, "frets");
  if (frets < 1) throw new InstrumentError("frets", "must be at least 1");
  for (let pitch = range.lowest; pitch <= range.highest; pitch++) {
    if (!tuning.some((open) => pitch >= open && pitch <= open + frets)) {
      throw new InstrumentError("range", `must lie within the strings' reach: ${pitch} is on no string`);
    }
  }
  return { ...fields, template: "fretboard", tuning, frets };
}

/**
 * The fingering picture for a written pitch, as an SVG string: the keyboard
 * over `span` (the instrument's range unless given), or the whole fretboard or
 * the recorder's holes, which take no span; with no pitch given, nothing marked
 * on it (every hole open). An
 * InstrumentError for a pitch outside the range.
 */
export function fingeringSvg(instrument: Instrument, written?: number, span: PitchRange = instrument.range): string {
  const { lowest, highest } = instrument.range;
  if (written !== undefined && (!Number.isInteger(written) || written < lowest || written > highest)) {
    throw new InstrumentError("range", `${written} is outside ${instrument.name}'s range, ${lowest} to ${highest}`);
  }
  if (instrument.template === "holes") {
    return holesSvg(written === undefined ? undefined : instrument.fingerings[written]);
  }
  return instrument.template === "fretboard"
    ? fretboardSvg(instrument.tuning, instrument.frets, written)
    : keyboardSvg(span, written);
}

/** The piano: concert pitch, C3 to C6, starting at C4 to G4. */
export const piano: Instrument = loadInstrument(pianoJson);

/** The mandolin: four courses G3 D4 A4 E5, concert pitch, G3 to B5, starting at D4 to E5. */
export const mandolin: Instrument = loadInstrument(mandolinJson);

/** The ukulele: G4 C4 E4 A4, the G string high, at pitch, fifteen frets, C4 to C6, starting at C4 to C5. */
export const ukulele: Instrument = loadInstrument(ukuleleJson);

/** The soprano recorder, named Recorder: Baroque fingering, written C4 to D6, sounding an octave up, starting at G4 to D5. */
export const recorder: Instrument = loadInstrument(recorderJson);

/** A holes file's fingerings: one for every written pitch of the range, each a fingering, none outside the range. */
function fingerings(value: unknown, range: PitchRange): Record<number, Fingering> {
  const given = object(value, "fingerings");
  const read: Record<number, Fingering> = {};
  for (const [pitch, fingering] of Object.entries(given)) {
    const midi = Number(pitch);
    if (!Number.isInteger(midi) || midi < range.lowest || midi > range.highest) {
      throw new InstrumentError(`fingerings.${pitch}`, `is outside the range, ${range.lowest} to ${range.highest}`);
    }
    if (!isFingering(fingering)) {
      throw new InstrumentError(`fingerings.${pitch}`, `is not a fingering: ${JSON.stringify(fingering)}`);
    }
    read[midi] = fingering;
  }
  for (let pitch = range.lowest; pitch <= range.highest; pitch++) {
    if (!(pitch in read)) throw new InstrumentError("fingerings", `has none for ${pitch}`);
  }
  return read;
}

function object(value: unknown, field: string): Json {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new InstrumentError(field, value === undefined ? "is missing" : "must be an object");
  }
  return value as Json;
}

function string(value: unknown, field: string): string {
  if (typeof value !== "string") {
    throw new InstrumentError(field, value === undefined ? "is missing" : "must be a string");
  }
  return value;
}

function integer(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    throw new InstrumentError(field, value === undefined ? "is missing" : "must be a whole number");
  }
  return value;
}

function pitchRange(value: unknown, field: string): PitchRange {
  const range = object(value, field);
  const lowest = integer(range.lowest, `${field}.lowest`);
  const highest = integer(range.highest, `${field}.highest`);
  if (highest < lowest) throw new InstrumentError(field, "highest must not be below lowest");
  return { lowest, highest };
}
