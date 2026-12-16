import { test } from "node:test";
import assert from "node:assert/strict";
import {
  fingeringSvg,
  InstrumentError,
  KEY_COLOURS,
  loadInstrument,
  mandolin,
  MARK_COLOUR,
  midiNumber,
  piano,
  songIn,
  songs,
  ukulele,
} from "../../src/index.ts";

const PIANO_JSON = {
  id: "piano",
  name: "Piano",
  template: "keyboard",
  transposition: 0,
  start: { lowest: 60, highest: 67 },
  range: { lowest: 48, highest: 84 },
  keys: ["C", "G", "F"],
};

/** The pitches of the keys an SVG draws pressed. */
function pressed(svg: string): number[] {
  return [...svg.matchAll(/<rect id="key-(\d+)"[^>]*fill="([^"]+)"/g)]
    .filter((m) => m[2] === KEY_COLOURS.pressed)
    .map((m) => Number(m[1]));
}

const isInstrumentError = (field: string) => (e: unknown) => e instanceof InstrumentError && e.field === field;

test("piano.json loads with plan 3.1's row: concert pitch, start C4-G4, range C3-C6, keys C, G, F", () => {
  assert.deepEqual(piano, PIANO_JSON);
});

test("fingeringSvg gives every written pitch in the piano's range a picture pressing that key", () => {
  for (let written = piano.range.lowest; written <= piano.range.highest; written++) {
    assert.deepEqual(pressed(fingeringSvg(piano, written)), [written], `written ${written}`);
  }
});

/** The pitches of the keys an SVG draws, low to high. */
const drawn = (svg: string) => [...svg.matchAll(/<rect id="key-(\d+)"/g)].map((m) => Number(m[1])).sort((a, b) => a - b);

test("fingeringSvg draws the instrument's range when given no span, and a span's octaves when given one", () => {
  const whole = drawn(fingeringSvg(piano, 60));
  assert.deepEqual([whole[0], whole[whole.length - 1], whole.length], [48, 84, 37]);
  const span = drawn(fingeringSvg(piano, 60, { lowest: 50, highest: 70 }));
  assert.deepEqual([span[0], span[span.length - 1], span.length], [48, 72, 25]);
  assert.deepEqual(pressed(fingeringSvg(piano, 60, { lowest: 48, highest: 72 })), [60]);
});

test("fingeringSvg throws an InstrumentError for B2 and C#6, just outside the piano's range", () => {
  for (const written of [47, 85]) {
    assert.throws(
      () => fingeringSvg(piano, written),
      (e: unknown) => isInstrumentError("range")(e) && (e as Error).message.includes(String(written)),
    );
  }
});

test("loadInstrument names a missing field", () => {
  for (const field of ["id", "name", "template", "transposition", "start", "range", "keys"]) {
    const json: Record<string, unknown> = { ...PIANO_JSON };
    delete json[field];
    assert.throws(() => loadInstrument(json), isInstrumentError(field), field);
  }
});

test("loadInstrument names a field of the wrong type", () => {
  assert.throws(() => loadInstrument([]), isInstrumentError("instrument"));
  assert.throws(() => loadInstrument({ ...PIANO_JSON, transposition: 0.5 }), isInstrumentError("transposition"));
  assert.throws(
    () => loadInstrument({ ...PIANO_JSON, range: { lowest: "C3", highest: 84 } }),
    isInstrumentError("range.lowest"),
  );
  assert.throws(() => loadInstrument({ ...PIANO_JSON, keys: ["C", 7, "F"] }), isInstrumentError("keys[1]"));
});

test("loadInstrument reads no fingeringIsPlaying: a file without it loads, and one still naming it loads the same", () => {
  assert.deepEqual(loadInstrument(PIANO_JSON), PIANO_JSON);
  assert.deepEqual(loadInstrument({ ...PIANO_JSON, fingeringIsPlaying: true }), PIANO_JSON);
  assert.equal("fingeringIsPlaying" in mandolin, false);
});

test("loadInstrument refuses a template other than the keyboard and the fretboard", () => {
  assert.throws(() => loadInstrument({ ...PIANO_JSON, template: "valves" }), isInstrumentError("template"));
});

test("loadInstrument refuses a start outside the range, an upside-down range and keys that are not three tonics", () => {
  assert.throws(
    () => loadInstrument({ ...PIANO_JSON, start: { lowest: 40, highest: 67 } }),
    isInstrumentError("start"),
  );
  assert.throws(
    () => loadInstrument({ ...PIANO_JSON, range: { lowest: 84, highest: 48 } }),
    isInstrumentError("range"),
  );
  assert.throws(() => loadInstrument({ ...PIANO_JSON, keys: ["C", "G"] }), isInstrumentError("keys"));
  assert.throws(() => loadInstrument({ ...PIANO_JSON, keys: ["C", "H", "F"] }), isInstrumentError("keys[1]"));
});

test("loadInstrument keeps a transposing instrument's transposition and a flat key", () => {
  const trumpet = loadInstrument({ ...PIANO_JSON, id: "trumpet", transposition: -2, keys: ["Bb", "Eb", "F"] });
  assert.equal(trumpet.transposition, -2);
  assert.deepEqual(trumpet.keys, ["Bb", "Eb", "F"]);
});

const MANDOLIN_JSON = {
  id: "mandolin",
  name: "Mandolin",
  template: "fretboard",
  transposition: 0,
  start: { lowest: 62, highest: 76 },
  range: { lowest: 55, highest: 83 },
  keys: ["G", "D", "A"],
  tuning: [55, 62, 69, 76],
  frets: 12,
};

/** The place an SVG's fretboard marks: string, fret and whether stopped (filled) or open (hollow). */
function marked(svg: string) {
  return [...svg.matchAll(/<circle id="fret-(\d+)-(\d+)"[^>]*fill="([^"]+)"/g)].map((m) => ({
    string: Number(m[1]),
    fret: Number(m[2]),
    stopped: m[3] === MARK_COLOUR,
  }));
}

test("mandolin.json loads with plan 3.1's row: concert pitch, start D4-E5, range G3-B5, keys G, D, A, strings G3 D4 A4 E5", () => {
  assert.deepEqual(mandolin, MANDOLIN_JSON);
});

test("fingeringSvg gives every written pitch in the mandolin's range one mark, at its lowest fret", () => {
  for (let written = mandolin.range.lowest; written <= mandolin.range.highest; written++) {
    // The highest open string at or below the pitch.
    const string = [55, 62, 69, 76].filter((open) => open <= written).length - 1;
    const fret = written - [55, 62, 69, 76][string];
    assert.deepEqual(marked(fingeringSvg(mandolin, written)), [{ string, fret, stopped: fret > 0 }], `written ${written}`);
  }
});

test("fingeringSvg marks the open strings G3 D4 A4 E5 open, each on its own string", () => {
  for (const [string, written] of [55, 62, 69, 76].entries()) {
    assert.deepEqual(marked(fingeringSvg(mandolin, written)), [{ string, fret: 0, stopped: false }], `written ${written}`);
  }
});

test("fingeringSvg marks a stopped note on each string at its fret: B3, G4, C5, B5", () => {
  for (const [written, string, fret] of [
    [59, 0, 4],
    [67, 1, 5],
    [72, 2, 3],
    [83, 3, 7],
  ]) {
    assert.deepEqual(marked(fingeringSvg(mandolin, written)), [{ string, fret, stopped: true }], `written ${written}`);
  }
});

test("fingeringSvg with no pitch draws each instrument with nothing marked, the picture otherwise as with one", () => {
  const viewBox = (s: string) => s.match(/viewBox="([^"]+)"/)![1];
  const span = { lowest: 48, highest: 72 };
  const keyboard = fingeringSvg(piano, undefined, span);
  assert.deepEqual(pressed(keyboard), []);
  assert.deepEqual(drawn(keyboard), drawn(fingeringSvg(piano, 60, span)));
  assert.equal(viewBox(keyboard), viewBox(fingeringSvg(piano, 60, span)));
  const fretboard = fingeringSvg(mandolin);
  assert.deepEqual(marked(fretboard), []);
  assert.equal(viewBox(fretboard), viewBox(fingeringSvg(mandolin, 67)));
});

test("fingeringSvg throws an InstrumentError for F#3 and C6, just outside the mandolin's range", () => {
  for (const written of [54, 84]) {
    assert.throws(
      () => fingeringSvg(mandolin, written),
      (e: unknown) => isInstrumentError("range")(e) && (e as Error).message.includes(String(written)),
    );
  }
});

test("loadInstrument names a fretboard's missing or wrong tuning and frets", () => {
  for (const field of ["tuning", "frets"]) {
    const json: Record<string, unknown> = { ...MANDOLIN_JSON };
    delete json[field];
    assert.throws(() => loadInstrument(json), isInstrumentError(field), field);
  }
  assert.throws(() => loadInstrument({ ...MANDOLIN_JSON, tuning: [] }), isInstrumentError("tuning"));
  assert.throws(() => loadInstrument({ ...MANDOLIN_JSON, tuning: [55, "D4", 69, 76] }), isInstrumentError("tuning[1]"));
  assert.throws(() => loadInstrument({ ...MANDOLIN_JSON, tuning: [55, 62.5, 69, 76] }), isInstrumentError("tuning[1]"));
  assert.throws(() => loadInstrument({ ...MANDOLIN_JSON, frets: 0 }), isInstrumentError("frets"));
});

test("loadInstrument refuses a fretboard range beyond the strings' reach", () => {
  assert.throws(
    () => loadInstrument({ ...MANDOLIN_JSON, range: { lowest: 54, highest: 83 }, start: { lowest: 62, highest: 76 } }),
    isInstrumentError("range"),
  );
  assert.throws(() => loadInstrument({ ...MANDOLIN_JSON, frets: 6 }), isInstrumentError("range"));
});

test("loadInstrument refuses a fretboard range with a gap between two strings that no fret reaches", () => {
  // G3 and E5 with seven frets reach 55-62 and 76-83: 63 to 75 are on no string.
  assert.throws(
    () => loadInstrument({ ...MANDOLIN_JSON, tuning: [55, 76], frets: 7 }),
    (e: unknown) => isInstrumentError("range")(e) && (e as Error).message.includes("63"),
  );
});

test("loadInstrument gives a keyboard no tuning or frets", () => {
  assert.deepEqual(loadInstrument({ ...PIANO_JSON, tuning: [55], frets: 3 }), PIANO_JSON);
});

const UKULELE_JSON = {
  id: "ukulele",
  name: "Ukulele",
  template: "fretboard",
  transposition: 0,
  start: { lowest: 60, highest: 72 },
  range: { lowest: 60, highest: 84 },
  keys: ["C", "F", "G"],
  tuning: [67, 60, 64, 69],
  frets: 15,
};

test("ukulele.json loads: at pitch, start C4-C5, range C4-C6, keys C, F, G, strings G4 C4 E4 A4 with the G string high, 15 frets", () => {
  assert.deepEqual(ukulele, UKULELE_JSON);
});

test("loadInstrument takes a tuning in the strings' order, which need not rise: the ukulele's re-entrant G4 C4 E4 A4", () => {
  assert.deepEqual(loadInstrument(UKULELE_JSON).tuning, [67, 60, 64, 69]);
  assert.deepEqual(loadInstrument({ ...MANDOLIN_JSON, tuning: [62, 55, 69, 76] }).tuning, [62, 55, 69, 76]);
});

test("fingeringSvg gives every written pitch in the ukulele's range one mark, at its lowest fret", () => {
  for (let written = ukulele.range.lowest; written <= ukulele.range.highest; written++) {
    const frets = UKULELE_JSON.tuning.map((open) => (written >= open ? written - open : Infinity));
    const fret = Math.min(...frets);
    const string = frets.indexOf(fret);
    assert.deepEqual(marked(fingeringSvg(ukulele, written)), [{ string, fret, stopped: fret > 0 }], `written ${written}`);
  }
  // G4 is the high G string open, not the C string's seventh fret; A4 the open A, not the G string's second.
  assert.deepEqual(marked(fingeringSvg(ukulele, 67)), [{ string: 0, fret: 0, stopped: false }]);
  assert.deepEqual(marked(fingeringSvg(ukulele, 69)), [{ string: 3, fret: 0, stopped: false }]);
});

test("fingeringSvg throws an InstrumentError for B3 and C#6, just outside the ukulele's range", () => {
  for (const written of [59, 85]) {
    assert.throws(
      () => fingeringSvg(ukulele, written),
      (e: unknown) => isInstrumentError("range")(e) && (e as Error).message.includes(String(written)),
    );
  }
});

test("every song's part lies in the ukulele's range in each of its keys", () => {
  for (const { id } of songs) {
    for (const key of ukulele.keys) {
      const midis = songIn(id, key, ukulele)
        .bars.flat()
        .flatMap((n) => (n.pitch ? [midiNumber(n.pitch)] : []));
      assert.ok(midis.length > 0, `${id} in ${key}`);
      assert.ok(
        Math.min(...midis) >= ukulele.range.lowest && Math.max(...midis) <= ukulele.range.highest,
        `${id} in ${key}: ${Math.min(...midis)} to ${Math.max(...midis)}`,
      );
    }
  }
});
