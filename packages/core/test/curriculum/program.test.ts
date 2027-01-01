import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  AbcError,
  midiNumber,
  NOTE_COMB_LOWEST,
  parseAbc,
  parseProgram,
  piano,
  ProgramError,
  programGroups,
  readProgram,
  recorder,
  type BarGroup,
  type ProgramSeries,
} from "../../src/index.ts";

const file = (...lines: string[]) => lines.join("\n");

const TWO = file(
  "% A program of two series.",
  "%%program-title First steps",
  "",
  "X:1",
  "T:Steps up",
  "%%series bars",
  "M:4/4",
  "L:1/4",
  "K:C",
  "C D E F | G A B c | c B A G | F E D C |]",
  "",
  "X:2",
  "T:A tune",
  "M:3/4",
  "L:1/4",
  "K:G",
  "G A B | d2 B | A2 G | G3 |]",
);

/** The NoteComb's range, F#3 to B5. */
const COMB = { lowest: NOTE_COMB_LOWEST, highest: NOTE_COMB_LOWEST + 29 };

const midis = (groups: BarGroup[]) => groups.flatMap((g) => g.phrase.bars.flat().flatMap((n) => (n.pitch ? [midiNumber(n.pitch)] : [])));

/** A one-tune program around `music`, in 4/4 with quarter notes. */
const one = (name: string, music: string, kind = "bars") =>
  parseProgram(file("%%program-title P", "", "X:3", `T:${name}`, `%%series ${kind}`, "M:4/4", "L:1/4", "K:C", music)).series[0];

test("parseProgram reads a program of two series: its title, their numbers, names, kinds, music and the built-in passes", () => {
  const program = parseProgram(TWO);
  assert.equal(program.title, "First steps");
  assert.deepEqual(program.passes, ["listen", "your-turn"]);
  assert.deepEqual(
    program.series.map((s) => [s.number, s.name, s.kind, s.passes]),
    [
      [1, "Steps up", "bars", ["listen", "your-turn"]],
      [2, "A tune", "score", ["listen", "your-turn"]],
    ],
  );
  assert.deepEqual(program.series[0].phrase, parseAbc(file("X:1", "M:4/4", "L:1/4", "K:C", "C D E F | G A B c | c B A G | F E D C |]")));
  assert.deepEqual(program.series[1].phrase, parseAbc(file("X:2", "M:3/4", "L:1/4", "K:G", "G A B | d2 B | A2 G | G3 |]")));
});

test("parseProgram reads the program's passes, and a series' own in place of them", () => {
  const program = parseProgram(
    file(
      "%%program-title P",
      "%%program-passes your-turn",
      "",
      "X:1",
      "T:Mine",
      "M:4/4",
      "K:C",
      "C8 |]",
      "",
      "X:2",
      "T:Its own",
      "%%program-passes listen listen your-turn",
      "M:4/4",
      "K:C",
      "C8 |]",
    ),
  );
  assert.deepEqual(program.passes, ["your-turn"]);
  assert.deepEqual(
    program.series.map((s) => s.passes),
    [["your-turn"], ["listen", "listen", "your-turn"]],
  );
});

test("parseProgram passes over comments, empty lines and other programs' %% directives", () => {
  const program = parseProgram(file("%%scale 0.8", "%%program-title P", "% a comment", "", "", "X:1", "T:A % its name", "%%staffwidth 500", "M:4/4", "K:C", "C8 |]", "", "% the end"));
  assert.deepEqual(
    program.series.map((s) => s.name),
    ["A"],
  );
});

test("parseProgram reads past a comment after X: and after each directive", () => {
  const program = parseProgram(
    file(
      "%%program-title First steps % the name",
      "%%program-passes your-turn listen % the passes",
      "",
      "X:7 % its number",
      "T:A",
      "%%series bars % a bar at a time",
      "%%program-passes listen % its own",
      ...TUNE,
    ),
  );
  assert.equal(program.title, "First steps");
  assert.deepEqual(program.passes, ["your-turn", "listen"]);
  assert.deepEqual(
    program.series.map((s) => [s.number, s.kind, s.passes]),
    [[7, "bars", ["listen"]]],
  );
});

test("programGroups gives a Bars series a bar a group, and a Score series two bars a group", () => {
  const [bars, score] = parseProgram(TWO).series;
  const b = programGroups(bars, piano);
  assert.deepEqual(
    b.map((g) => [g.bar, g.phrase.bars.length]),
    [
      [1, 1],
      [2, 1],
      [3, 1],
      [4, 1],
    ],
  );
  assert.deepEqual(b[1].phrase.bars[0], bars.phrase.bars[1]);
  const s = programGroups(score, piano);
  assert.deepEqual(
    s.map((g) => [g.bar, g.phrase.bars.length]),
    [
      [1, 2],
      [3, 2],
    ],
  );
  assert.deepEqual(s[0].phrase.key, score.phrase.key);
  assert.deepEqual(s[0].phrase.time, score.phrase.time);
});

test("programGroups keeps a series in its written key and octave where it fits", () => {
  const [bars] = parseProgram(TWO).series;
  assert.deepEqual(
    programGroups(bars, piano).map((g) => g.phrase),
    bars.phrase.bars.map((bar) => ({ ...bars.phrase, bars: [bar] })),
  );
});

test("programGroups moves a series by whole octaves onto the NoteComb and the recorder", () => {
  // G3 to B5 fits the NoteComb as written, and no octave of the recorder.
  const low = one("Low", "G, B, D G | B d g b |]");
  assert.deepEqual(midis(programGroups(low, piano, undefined, COMB)), [55, 59, 62, 67, 71, 74, 79, 83]);
  assert.throws(() => programGroups(low, recorder), { name: "RangeError", message: /series 3, "Low", fits no octave of Recorder's range/ });
  // C6 to F6 is moved two octaves down onto each.
  const high = one("High", "c'' d'' e'' f'' |]");
  assert.deepEqual(midis(programGroups(high, recorder)), [72, 74, 76, 77]);
  assert.deepEqual(midis(programGroups(high, piano, undefined, COMB)), [72, 74, 76, 77]);
  // With a staff, the octave putting the most notes on it.
  assert.deepEqual(midis(programGroups(high, piano, { lowest: 60, highest: 67 })), [60, 62, 64, 65]);
});

test("programGroups refuses a series no octave fits, naming it and the instrument", () => {
  // C4 to F6 is wider than the NoteComb's and the recorder's ranges, and fits the piano's.
  const wide = one("Too wide", "C E G c | e g c' f' |]");
  assert.throws(() => programGroups(wide, piano, undefined, COMB), {
    name: "RangeError",
    message: /series 3, "Too wide", fits no octave of 54 to 83 on Piano/,
  });
  assert.throws(() => programGroups(wide, recorder), { name: "RangeError", message: /series 3, "Too wide", fits no octave of Recorder's range/ });
  assert.equal(programGroups(wide, piano).length, 2);
});

test("programGroups moves rests and ties with their notes, the rests unchanged", () => {
  const series: ProgramSeries = one("Rests", "c'' z c''2- | c''4 |]", "score");
  const [group] = programGroups(series, recorder);
  const notes = group.phrase.bars.flat();
  assert.equal(notes[1].pitch, null);
  assert.equal(notes[2].tie, true);
  assert.deepEqual(midis([group]), [84, 84, 84]);
});

/** The program is refused with a ProgramError on `line` whose words match `words`. */
function refuses(source: string, line: number, words: RegExp) {
  assert.throws(
    () => parseProgram(source),
    (e: unknown) => {
      assert.ok(e instanceof ProgramError, String(e));
      assert.equal(e.line, line, e.message);
      assert.match(e.message, words);
      assert.match(e.message, new RegExp(`^line ${line}: `));
      assert.notEqual(e.instead, "");
      return true;
    },
  );
}

const TUNE = ["M:4/4", "K:C", "C8 |]"];

test("parseProgram refuses a program with no title", () => {
  refuses(file("X:1", "T:A", ...TUNE), 1, /no title: write %%program-title/);
  refuses(file("", "X:1", "T:A", ...TUNE), 2, /no title/);
  refuses("", 1, /no title/);
  refuses(file("%%program-title", "", "X:1", "T:A", ...TUNE), 1, /has no title: write the program's name/);
});

test("parseProgram refuses a program with no tune", () => {
  refuses(file("%%program-title P", "% nothing yet"), 2, /no tune: a tune starts with X:/);
});

test("parseProgram refuses a tune with no X:", () => {
  refuses(file("%%program-title P", "", "T:A", ...TUNE), 3, /outside a tune: a tune starts with X:/);
  refuses(file("%%program-title P", "", "X:1", "T:A", ...TUNE, "", "T:B", ...TUNE), 9, /outside a tune/);
});

test("parseProgram refuses an X: that is no number", () => {
  refuses(file("%%program-title P", "", "X:one", "T:A", ...TUNE), 3, /X:one is not a series number/);
});

test("parseProgram refuses a tune with no T:", () => {
  refuses(file("%%program-title P", "", "X:1", ...TUNE), 3, /X:1 has no T:/);
  refuses(file("%%program-title P", "", "X:1", "T:", ...TUNE), 3, /X:1 has no T:/);
});

test("parseProgram refuses a number used twice", () => {
  refuses(file("%%program-title P", "", "X:1", "T:A", ...TUNE, "", "X:1", "T:B", ...TUNE), 9, /X:1 is used twice: the first is on line 3/);
});

test("parseProgram refuses a tune with no notes", () => {
  refuses(file("%%program-title P", "", "X:4", "T:Quiet", "M:4/4", "K:C", "z8 |]"), 3, /X:4 has no notes/);
});

test("parseProgram refuses a %%program- or %%series directive it does not know", () => {
  refuses(file("%%program-title P", "%%program-tempo 90", "", "X:1", "T:A", ...TUNE), 2, /%%program-tempo is not a program directive/);
  refuses(file("%%program-title P", "", "X:1", "T:A", "%%series loop", ...TUNE), 5, /"loop" is not a kind of series: write %%series bars or %%series score/);
  refuses(file("%%program-title P", "", "X:1", "T:A", "%%series-kind bars", ...TUNE), 5, /%%series-kind is not a directive/);
  refuses(file("%%program-title P", "", "X:1", "T:A", "%%program-title Q", ...TUNE), 5, /%%program-title goes before the first tune/);
  refuses(file("%%program-title P", "%%series bars", "", "X:1", "T:A", ...TUNE), 2, /%%series goes inside its tune/);
  refuses(file("%%program-title P", "", "X:1", "T:A", ...TUNE, "", "%%program-passes listen", "", "X:2", "T:B", ...TUNE), 9, /%%program-passes goes before the first tune/);
});

test("parseProgram refuses a pass it does not know", () => {
  refuses(file("%%program-title P", "%%program-passes listen repeat", "", "X:1", "T:A", ...TUNE), 2, /"repeat" is not a pass: write listen, your-turn or both/);
  refuses(file("%%program-title P", "", "X:1", "T:A", "%%program-passes", ...TUNE), 5, /names no pass/);
});

test("parseProgram passes on the ABC reader's own fault, its line counted in the whole file", () => {
  assert.throws(() => parseProgram(file("%%program-title P", "", "X:1", "T:A", ...TUNE, "", "X:2", "T:B", "M:4/4", "K:C", "[CEG]8 |]")), (e: unknown) => {
    assert.ok(e instanceof AbcError, String(e));
    assert.equal(e.line, 13);
    assert.match(e.message, /^line 13, column 1, "\[CEG\]": chords are not supported yet/);
    return true;
  });
});

test("readProgram gives every fault, the first in each tune and each outside them, and the program it could read", () => {
  const { program, faults } = readProgram(
    file(
      "%%program-tempo 90", // 1: no such directive
      "X:1", // 2: no title before it
      "T:Two faults",
      "M:4/4",
      "K:C",
      "[CEG]8 | C9 |]", // 6: the chord, and not the length after it
      "",
      "T:No number", // 8: one fault for the run of lines
      "%%series bars",
      ...TUNE,
      "",
      "X:2",
      "T:Good",
      ...TUNE,
      "",
      "%%program-title Late", // 20
      "X:2", // 21: used already
      "T:Again",
      ...TUNE,
    ),
  );
  assert.deepEqual(
    faults.map((fault) => fault.line),
    [1, 2, 6, 8, 20, 21],
  );
  assert.ok(faults.every((fault) => fault.instead));
  assert.deepEqual(
    program.series.map((s) => s.name),
    ["Good"],
  );
});

test("readProgram finds nothing in a good program, and gives what parseProgram does", () => {
  assert.deepEqual(readProgram(TWO), { program: parseProgram(TWO), faults: [] });
});

// The example programs published with the site, for teachers to copy.
const PROGRAMS = join(import.meta.dirname, "..", "..", "..", "..", "site", "programs");

test("every example program in site/programs reads without a fault, each of its series fitting the piano", () => {
  const names = readdirSync(PROGRAMS).filter((name) => name.endsWith(".abc"));
  assert.deepEqual(names.sort(), ["durations.abc", "first-term.abc", "keys.abc", "octaves.abc", "songs.abc", "starter.abc"]);
  for (const name of names) {
    const program = parseProgram(readFileSync(join(PROGRAMS, name), "utf8"));
    assert.ok(program.title, name);
    for (const series of program.series) {
      const groups = programGroups(series, piano);
      assert.equal(groups.length, Math.ceil(series.phrase.bars.length / (series.kind === "bars" ? 1 : 2)), `${name} X:${series.number}`);
    }
  }
});

// The teacher's guide, docs/program-files.md.
const GUIDE = readFileSync(join(import.meta.dirname, "..", "..", "..", "..", "docs", "program-files.md"), "utf8");

test("every bar the guide's table of symbols shows is read by the ABC reader, under the fields its row gives", () => {
  const from = GUIDE.indexOf("## Every symbol the trainer reads");
  const to = GUIDE.indexOf("\n## ", from + 1);
  assert.ok(from >= 0 && to > from, "the guide has no table of symbols");
  const rows = GUIDE.slice(from, to)
    .split(/\r?\n/)
    .filter((line) => line.startsWith("|") && !line.startsWith("| Symbol") && !line.startsWith("| ---"));
  assert.ok(rows.length >= 30, `${rows.length} rows`);
  /** The code spans in a cell, a table's escaped \| read as |. */
  const spans = (cell: string) => [...cell.matchAll(/`([^`]+)`/g)].map((m) => m[1].replaceAll("\\|", "|"));
  for (const row of rows) {
    const cells = row.split(/(?<!\\)\|/).slice(1, -1);
    assert.equal(cells.length, 4, row);
    const fields = new Map([
      ["M", "M:4/4"],
      ["L", "L:1/4"],
      ["K", "K:C"],
    ]);
    for (const field of spans(cells[2])) fields.set(field[0], field);
    const [bar] = spans(cells[3]);
    assert.ok(bar, row);
    assert.doesNotThrow(() => parseAbc(["X:1", fields.get("M"), fields.get("L"), fields.get("K"), bar].join("\n")), row);
  }
});
