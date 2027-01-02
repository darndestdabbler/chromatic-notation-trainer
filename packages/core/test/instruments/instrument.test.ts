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
  recorder,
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

test("loadInstrument refuses a template other than the keyboard, the fretboard and the holes", () => {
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

/** Baroque (English) fingerings for the recorders in C, the first choice of Dolmetsch Online's text chart, thumb then holes 1 to 7. */
const RECORDER_FINGERINGS: Record<number, string> = {
  60: "xxxxxxxx",
  61: "xxxxxxxh",
  62: "xxxxxxxo",
  63: "xxxxxxho",
  64: "xxxxxxoo",
  65: "xxxxxoxx",
  66: "xxxxoxxo",
  67: "xxxxoooo",
  68: "xxxoxxho",
  69: "xxxooooo",
  70: "xxoxxooo",
  71: "xxoooooo",
  72: "xoxooooo",
  73: "oxxooooo",
  74: "ooxooooo",
  75: "ooxxxxxo",
  76: "hxxxxxoo",
  77: "hxxxxoxo",
  78: "hxxxoxoo",
  79: "hxxxoooo",
  80: "hxxoxooo",
  81: "hxxooooo",
  82: "hxxooxxo",
  83: "hxxoxxoo",
  84: "hxooxxoo",
  85: "hxoxxoxo",
  86: "hxoxxoxo",
};

const RECORDER_JSON = {
  id: "recorder",
  name: "Recorder",
  template: "holes",
  transposition: 12,
  start: { lowest: 67, highest: 74 },
  range: { lowest: 60, highest: 86 },
  keys: ["C", "G", "F"],
  fingerings: RECORDER_FINGERINGS,
};

/** The holes an SVG of the recorder draws covered, blue, and the thumb's half if drawn. */
function holesCovered(svg: string): string[] {
  const holes = [...svg.matchAll(/<circle id="hole-([^"]+)"[^>]*fill="([^"]+)"/g)]
    .filter((m) => m[2] === MARK_COLOUR)
    .map((m) => m[1]);
  return svg.includes('id="hole-thumb-half"') ? ["thumb-half", ...holes] : holes;
}

test("sopranoRecorder.json loads: Recorder, Baroque fingering, sounding an octave up, start G4-D5, range C4-D6, keys C, G, F", () => {
  assert.deepEqual(recorder, RECORDER_JSON);
});

test("every written pitch of the recorder's range has a fingering, and none outside it", () => {
  if (recorder.template !== "holes") throw new Error("the recorder is on the holes template");
  const pitches = Object.keys(recorder.fingerings).map(Number).sort((a, b) => a - b);
  assert.deepEqual(pitches, Array.from({ length: 27 }, (_, i) => 60 + i));
});

test("fingeringSvg draws every written pitch of the recorder's range with its fingering's holes covered", () => {
  for (let written = recorder.range.lowest; written <= recorder.range.highest; written++) {
    const f = RECORDER_FINGERINGS[written];
    const want = [
      ...(f[0] === "h" ? ["thumb-half"] : f[0] === "x" ? ["thumb"] : []),
      ...[1, 2, 3, 4, 5].filter((h) => f[h] === "x").map(String),
      ...[6, 7].flatMap((h) => (f[h] === "x" ? [`${h}b`, `${h}a`] : f[h] === "h" ? [`${h}a`] : [])),
    ];
    assert.deepEqual(holesCovered(fingeringSvg(recorder, written)).sort(), want.sort(), `written ${written}`);
  }
});

test("the recorder's Baroque fingerings: C4 all covered, G4 the thumb and 1 to 3, E5 the thumb pinched with 1 to 5, F4 the fork", () => {
  assert.deepEqual(holesCovered(fingeringSvg(recorder, 60)).sort(), ["1", "2", "3", "4", "5", "6a", "6b", "7a", "7b", "thumb"]);
  assert.deepEqual(holesCovered(fingeringSvg(recorder, 67)), ["thumb", "1", "2", "3"]);
  assert.deepEqual(holesCovered(fingeringSvg(recorder, 76)), ["thumb-half", "1", "2", "3", "4", "5"]);
  // The Baroque F: hole 5 open, 6 and 7 covered (German fingering covers 5 and opens 6 and 7).
  assert.deepEqual(holesCovered(fingeringSvg(recorder, 65)), ["thumb", "1", "2", "3", "4", "6b", "6a", "7b", "7a"]);
});

test("fingeringSvg with no pitch draws the recorder with every hole open", () => {
  assert.deepEqual(holesCovered(fingeringSvg(recorder)), []);
});

test("fingeringSvg throws an InstrumentError for B3 and D#6, just outside the recorder's range", () => {
  for (const written of [59, 87]) {
    assert.throws(
      () => fingeringSvg(recorder, written),
      (e: unknown) => isInstrumentError("range")(e) && (e as Error).message.includes(String(written)),
    );
  }
});

test("loadInstrument refuses a holes file missing fingerings, missing a pitch's, or naming one outside the range or malformed", () => {
  const { fingerings: _, ...without } = RECORDER_JSON;
  assert.throws(() => loadInstrument(without), isInstrumentError("fingerings"));
  const { 70: _missing, ...gap } = RECORDER_FINGERINGS;
  assert.throws(
    () => loadInstrument({ ...RECORDER_JSON, fingerings: gap }),
    (e: unknown) => isInstrumentError("fingerings")(e) && (e as Error).message.includes("70"),
  );
  assert.throws(
    () => loadInstrument({ ...RECORDER_JSON, fingerings: { ...RECORDER_FINGERINGS, 87: "hxoxxoxo" } }),
    isInstrumentError("fingerings.87"),
  );
  assert.throws(
    () => loadInstrument({ ...RECORDER_JSON, fingerings: { ...RECORDER_FINGERINGS, 64: "xxxxxhoo" } }),
    isInstrumentError("fingerings.64"),
  );
});

test("every song's part lies in the recorder's range in each of its keys", () => {
  for (const { id } of songs) {
    for (const key of recorder.keys) {
      const midis = songIn(id, key, recorder)
        .bars.flat()
        .flatMap((n) => (n.pitch ? [midiNumber(n.pitch)] : []));
      assert.ok(midis.length > 0, `${id} in ${key}`);
      assert.ok(
        Math.min(...midis) >= recorder.range.lowest && Math.max(...midis) <= recorder.range.highest,
        `${id} in ${key}: ${Math.min(...midis)} to ${Math.max(...midis)}`,
      );
    }
  }
});