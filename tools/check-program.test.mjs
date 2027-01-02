import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { musicRefusals, programRefusals } from "@cnt/core";

import { checkProgram, inWords } from "./check-program.mjs";
import { readText } from "./read-text.mjs";

const root = join(import.meta.dirname, "..");
const programs = join(root, "site", "programs");
const temporary = mkdtempSync(join(tmpdir(), "check-program-"));
after(() => rmSync(temporary, { recursive: true }));

const lines = (...all) => all.join("\n");
/** A program of one tune whose music, on line 7, is `music`. */
const music = (text) => lines("%%program-title P", "X:1", "T:A", "M:4/4", "L:1/4", "K:C", text);
/** A program of one tune whose header, from line 4, is `fields`. */
const header = (...fields) => lines("%%program-title P", "X:1", "T:A", ...fields);
const TUNE = ["M:4/4", "L:1/4", "K:C", "C4 |]"];

/** A bad sample for each row of docs/program-files.md's two tables of refusals, and the line at fault. */
const SAMPLES = {
  chord: [music("[CEG]4 |]"), 7],
  repeat: [music("|: C4 :|"), 7],
  ending: [music("C4 |1 C4 |]"), 7],
  tuplet: [music("(3CDE C2 |]"), 7],
  slur: [music("(C2 D2) |]"), 7],
  graceNote: [music("{g}C4 |]"), 7],
  decoration: [music("!trill!C4 |]"), 7],
  annotation: [music('"C"C4 |]'), 7],
  brokenRhythm: [music("C>D C2 |]"), 7],
  lyrics: [music("C4 |]\nw: la"), 8],
  secondVoice: [music("C4 & E4 |]"), 7],
  fieldInMusic: [music("C4 |\nM:3/4\nC3 |]"), 8],
  doubleAccidental: [music("^^C4 |]"), 7],
  noSingleNote: [music("C4 |\nC5 |]"), 8],
  notALength: [music("C0 C4 |]"), 7],
  pickup: [music("C | C4 |]"), 7],
  shortBar: [music("C4 |\nC2 |]"), 8],
  longBar: [music("C4 |\nC4 C |]"), 8],
  invisibleRest: [music("C2 x2 |]"), 7],
  wholeBarRest: [music("C4 | Z |]"), 7],
  markedRest: [music("C2 ^z2 |]"), 7],
  tieFromNothing: [music("z- C3 |]"), 7],
  tieToNothing: [music("C4- |]"), 7],
  barLine: [music("C4 [| C4 |]"), 7],
  continuation: [music("C2 \\ C2 |]"), 7],
  noMetre: [header("L:1/4", "K:C", "C4 |]"), 5],
  metre: [header("M:none", "K:C", "C4 |]"), 4],
  unit: [header("M:4/4", "L:1", "K:C", "C4 |]"), 5],
  key: [header("M:4/4", "K:D dor", "C8 |]"), 5],
  musicBeforeKey: [header("M:4/4", "C8 |]"), 5],
  noKey: [header("M:4/4", "L:1/4"), 5],
  notATune: [lines("%%program-title P", " X:1", "T:A", ...TUNE), 2],
  unknown: [music("C2 ? C2 |]"), 7],
  noTitle: [lines("", "X:1", "T:A", ...TUNE), 2],
  emptyTitle: [lines("%%program-title", "X:1", "T:A", ...TUNE), 1],
  noTune: [lines("%%program-title P", "% nothing yet"), 2],
  outsideTune: [lines(music("C4 |"), "", "D4 |]"), 9],
  notANumber: [lines("%%program-title P", "X:one", "T:A", ...TUNE), 2],
  numberTwice: [lines(music("C4 |]"), "", "X:1", "T:B", ...TUNE), 9],
  noName: [lines("%%program-title P", "", "X:1", ...TUNE), 3],
  noNotes: [lines("%%program-title P", "", "X:1", "T:A", "M:4/4", "L:1/4", "K:C", "z4 |]"), 3],
  programDirective: [lines("%%program-title P", "%%program-tempo 90", "X:1", "T:A", ...TUNE), 2],
  seriesDirective: [header("%%series-kind bars", ...TUNE), 4],
  seriesKind: [header("%%series loop", ...TUNE), 4],
  unknownPass: [lines("%%program-title P", "%%program-passes listen sing", "X:1", "T:A", ...TUNE), 2],
  noPass: [header("%%program-passes", ...TUNE), 4],
  latePasses: [lines(music("C4 |]"), "", "%%program-passes listen"), 9],
  lateTitle: [header("%%program-title Q", ...TUNE), 4],
  seriesOutside: [lines("%%program-title P", "%%series bars", "X:1", "T:A", ...TUNE), 2],
};

const refusals = { ...musicRefusals, ...programRefusals };

test("there is a bad sample for each refusal in the format's table", () => {
  assert.deepEqual(Object.keys(SAMPLES), Object.keys(refusals));
});

for (const [name, [source, line]] of Object.entries(SAMPLES)) {
  test(`a bad sample, ${name}, fails on its line with what to write instead`, () => {
    const { faults } = checkProgram(source);
    assert.equal(faults?.length, 1, JSON.stringify(faults));
    assert.equal(faults[0].line, line, faults[0].message);
    assert.equal(faults[0].instead, refusals[name].instead);
    // The same refusal, and not another with the same replacement.
    const words = refusals[name].says.split(/\{\w+\}/).filter(Boolean);
    for (const part of words) assert.ok(faults[0].message.includes(part), `${faults[0].message} lacks ${part}`);
    assert.ok(inWords({ faults }).includes(`line ${line}`));
    assert.ok(inWords({ faults }).includes(`Write instead: ${refusals[name].instead}`));
  });
}

test("the six programs in site/programs pass, each series described", () => {
  const files = readdirSync(programs).filter((file) => file.endsWith(".abc"));
  assert.equal(files.length, 6);
  for (const file of files) {
    const result = checkProgram(readFileSync(join(programs, file), "utf8"));
    assert.equal(result.faults, undefined, file);
    assert.ok(result.title && result.series.length, file);
    for (const series of result.series) {
      assert.ok(series.notes > 0 && series.music.length === series.bars, `${file} X:${series.number}`);
    }
  }
});

test("the programs an AI wrote for the guide's page pass, three series in the worked example", () => {
  const example = join(root, "site", "examples", "ai");
  for (const file of readdirSync(example).filter((name) => name.endsWith(".abc"))) {
    assert.equal(checkProgram(readFileSync(join(example, file), "utf8")).faults, undefined, file);
  }
  assert.equal(checkProgram(readFileSync(join(example, "hot-cross-buns.abc"), "utf8")).series.length, 3);
});

test("checkProgram says what a series holds: its notes at the pitch they sound, bars, key and range", () => {
  const result = checkProgram(lines("%%program-title P", "", "X:3", "T:A", "%%series bars", "M:3/4", "L:1/4", "K:Bb", "B, z E- | E =B c' |]"));
  assert.deepEqual(result, {
    title: "P",
    passes: ["listen", "your-turn"],
    series: [
      {
        number: 3,
        name: "A",
        kind: "bars",
        passes: ["listen", "your-turn"],
        metre: "3/4",
        key: "Bb major",
        bars: 2,
        notes: 5,
        range: { lowest: "Bb3", highest: "C6" },
        music: ["Bb3 z Eb4-", "Eb4 B4 C6"],
      },
    ],
  });
  assert.equal(
    inWords(result),
    lines(
      "P",
      "Passes: listen, your-turn",
      "",
      "X:3 A",
      "  a bar at a time; passes: listen, your-turn",
      "  5 notes, 2 bars of 3/4, Bb major, Bb3 to C6",
      "  Bb3 z Eb4- | Eb4 B4 C6",
    ),
  );
});

test("the command exits 0 on a good program and 1 on a bad one, --json printing the same as JSON", () => {
  const run = (...args) =>
    spawnSync(process.execPath, ["--import", "tsx", join("tools", "check-program.mjs"), ...args], { cwd: root, encoding: "utf8", timeout: 60000 });
  const good = join(programs, "starter.abc");
  const json = run(good, "--json");
  assert.equal(json.status, 0, json.stderr);
  assert.deepEqual(JSON.parse(json.stdout), checkProgram(readFileSync(good, "utf8")));
  const bad = join(temporary, "bad.abc");
  writeFileSync(bad, SAMPLES.chord[0]);
  const words = run(bad);
  assert.equal(words.status, 1);
  assert.match(words.stderr, /line 7, column 1, "\[CEG\]": chords are not supported yet\n {2}Write instead: One note at a time/);
  assert.equal(run().status, 1);
});

test("readText reads a file without its byte order mark, and an address, and says when neither is there", async () => {
  const file = join(temporary, "bom.abc");
  writeFileSync(file, "\uFEFFX:1");
  assert.equal(await readText(file), "X:1");
  await assert.rejects(readText(join(temporary, "missing.abc")), /missing\.abc/);
  const server = createServer((request, response) => response.writeHead(request.url === "/a.abc" ? 200 : 404).end("X:2"));
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  try {
    const site = `http://127.0.0.1:${server.address().port}`;
    assert.equal(await readText(`${site}/a.abc`), "X:2");
    await assert.rejects(readText(`${site}/b.abc`), /b\.abc could not be fetched: status 404/);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
