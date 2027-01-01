import { test } from "node:test";
import assert from "node:assert/strict";
import { AbcError, appTitle, parseAbc, parseProgram, piano, programGroups, ProgramError, readProgram } from "../src/index.ts";

test("appTitle names the app", () => {
  assert.equal(appTitle, "Chromatic Notation Trainer");
});

test("the index exports the ABC reader", () => {
  assert.equal(parseAbc("X:1\nM:4/4\nK:C\nC8 |]").bars.length, 1);
  assert.throws(() => parseAbc("X:1\nM:4/4\nK:C\n[CEG]"), AbcError);
});

test("the index exports the program reader", () => {
  const program = parseProgram("%%program-title A\n\nX:1\nT:One\nM:4/4\nK:C\nC8 |]\n");
  assert.equal(programGroups(program.series[0], piano).length, 1);
  assert.equal(readProgram("").faults.length, 2);
  assert.throws(() => parseProgram("X:1\nT:One\nM:4/4\nK:C\nC8 |]\n"), ProgramError);
});
