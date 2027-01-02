import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { constructs, directives, inWords, musicRefusals, programRefusals } from "../../src/music/programFormat.ts";

const root = join(import.meta.dirname, "..", "..", "..", "..");

test("inWords fills in each name a refusal's words have, whatever the value holds", () => {
  assert.equal(inWords(musicRefusals.shortBar, { bar: 2, metre: "M:4/4" }), "bar 2 is too short for M:4/4");
  assert.equal(inWords(programRefusals.notANumber, { value: "$&" }), "X:$& is not a series number: write a whole number, such as X:3");
  assert.equal(inWords(musicRefusals.chord), "chords are not supported yet");
});

/** The rows of each table in the teacher's page whose first heading is `heading`, a table's escaped \| read as |. */
function pageTables(heading: string): string[][][] {
  const page = readFileSync(join(root, "docs", "program-files.md"), "utf8").replaceAll("\r\n", "\n");
  return page
    .split("\n\n")
    .filter((block) => block.startsWith(`| ${heading} |`))
    .map((block) =>
      block
        .trimEnd()
        .split("\n")
        .slice(2)
        .map((row) => row.split(/(?<!\\)\|/).slice(1, -1).map((cell) => cell.trim().replaceAll("\\|", "|"))),
    );
}

test("the teacher's page, docs/program-files.md, shows the table's rows and no other", () => {
  assert.deepEqual(pageTables("Symbol"), [[...constructs, ...directives].map((c) => [c.symbol, c.meaning, c.under, c.bar])]);
  assert.deepEqual(
    pageTables("What you wrote"),
    [musicRefusals, programRefusals].map((refusals) => Object.values(refusals).map((r) => [r.wrote, r.instead])),
  );
});

test("site/schemas/program-format-1.json is the table, written by tools/build-program-format.mjs", () => {
  const summary = JSON.parse(readFileSync(join(root, "site", "schemas", "program-format-1.json"), "utf8"));
  assert.equal(summary.format, 1);
  assert.deepEqual(summary.directives, directives);
  assert.deepEqual(summary.constructs, constructs);
  assert.deepEqual(summary.refused, { music: musicRefusals, program: programRefusals });
});
