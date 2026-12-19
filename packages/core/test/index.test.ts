import { test } from "node:test";
import assert from "node:assert/strict";
import { AbcError, appTitle, parseAbc } from "../src/index.ts";

test("appTitle names the app", () => {
  assert.equal(appTitle, "Chromatic Notation Trainer");
});

test("the index exports the ABC reader", () => {
  assert.equal(parseAbc("X:1\nM:4/4\nK:C\nC8 |]").bars.length, 1);
  assert.throws(() => parseAbc("X:1\nM:4/4\nK:C\n[CEG]"), AbcError);
});
