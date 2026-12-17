import { test } from "node:test";
import assert from "node:assert/strict";
import { appTitle } from "../src/index.ts";

test("appTitle names the app", () => {
  assert.equal(appTitle, "Chromatic Notation Trainer");
});
