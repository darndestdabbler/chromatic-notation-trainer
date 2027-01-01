import { test } from "node:test";
import assert from "node:assert/strict";
import { practicePass } from "../../src/index.ts";

const LISTEN = { phase: "listen", words: "Listen" };
const YOUR_TURN = { phase: "your-turn", words: "Your turn" };

test("practicePass gives Listen, then Your turn, then round again, at full speed", () => {
  assert.deepEqual(
    Array.from({ length: 6 }, (_, k) => practicePass(k)),
    [LISTEN, YOUR_TURN, LISTEN, YOUR_TURN, LISTEN, YOUR_TURN],
  );
  assert.deepEqual(practicePass(1000), LISTEN);
  assert.deepEqual(practicePass(1001), YOUR_TURN);
});

test("practicePass gives a pass no speed", () => {
  assert.equal("speed" in practicePass(0), false);
});

test("practicePass names a pass that is not a whole number from 0", () => {
  for (const k of [-1, 1.5]) {
    assert.throws(() => practicePass(k), (e: unknown) => e instanceof RangeError && /pass/.test(e.message));
  }
});
