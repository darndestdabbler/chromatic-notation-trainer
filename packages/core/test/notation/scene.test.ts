import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { loadNotation, quarterNoteScene, resolveHead } from "../../src/index.ts";

const kite = () =>
  loadNotation(
    JSON.parse(
      readFileSync(join(import.meta.dirname, "..", "..", "fixtures", "kite-4-369-config.json"), "utf8"),
    ),
  );

const SKYBLUE = "#50b4e9";
const ROSE = "#cc79a7";
const BLACK = "#000000";

/** The Kite table the fixture documents, by pitch class. */
function kiteTable(pc: number) {
  return {
    shape: pc % 4 === 0 || pc % 4 === 3 ? "kite-down" : "kite-up",
    hollow: pc % 2 === 1,
    color: [SKYBLUE, ROSE, BLACK][pc % 3],
  };
}

test("resolveHead follows the Kite table for all twelve pitch classes", () => {
  const notation = kite();
  for (let pc = 0; pc < 12; pc++) {
    assert.deepEqual(resolveHead(notation, pc, "crotchet"), kiteTable(pc), `pitch class ${pc}`);
  }
});

test("resolveHead lets a later rule override an earlier one, and skips rules for other durations", () => {
  const notation = kite();
  notation.noteheadRules.push(
    { name: "minims red", priority: 9, match: { pitchClasses: "all", durations: ["minim"] }, apply: { color: "#ff0000" } },
    { name: "C green", priority: 10, match: { pitchClasses: [0], durations: "all" }, apply: { color: "#00ff00" } },
  );
  assert.equal(resolveHead(notation, 0, "crotchet").color, "#00ff00");
  assert.equal(resolveHead(notation, 2, "crotchet").color, BLACK);
  assert.equal(resolveHead(notation, 2, "minim").color, "#ff0000");
});

test("quarterNoteScene places each of the twelve pitch classes a semitone apart, middle C on the midpoint", () => {
  const notation = kite();
  for (let pc = 0; pc < 12; pc++) {
    const scene = quarterNoteScene(notation, 60 + pc);
    assert.equal(scene.head.y, pc, `MIDI ${60 + pc}`);
    assert.deepEqual(
      { shape: scene.head.shape, hollow: scene.head.hollow, color: scene.head.color },
      kiteTable(pc),
      `MIDI ${60 + pc}`,
    );
  }
  assert.equal(quarterNoteScene(notation, 48).head.y, -12);
  assert.equal(quarterNoteScene(notation, 72).head.y, 12);
});

test("quarterNoteScene draws the 3-6-9 staff around the midpoint", () => {
  assert.deepEqual(quarterNoteScene(kite(), 60).staffLines, [-9, -6, -3, 3, 6, 9]);
});

test("quarterNoteScene puts the stem up below the midpoint and down from it, on the shape's anchor", () => {
  const notation = kite();
  const low = quarterNoteScene(notation, 57);
  assert.equal(low.stem?.direction, "up");
  assert.equal(low.stem?.x, 0);
  assert.equal(low.stem?.y1, -3 + 1.8);
  assert.equal(low.stem?.y2, -3 + 10.5);
  const middle = quarterNoteScene(notation, 60);
  assert.equal(middle.stem?.direction, "down");
  assert.equal(middle.stem?.y1, -1.8);
  assert.equal(middle.stem?.y2, -10.5);
});

test("quarterNoteScene adds the ledgers the Kite templates call for", () => {
  const notation = kite();
  const ledgersAt = (midi: number) => quarterNoteScene(notation, midi).ledgers;
  // Middle C and the two semitones above it take the ledger between the staves.
  assert.deepEqual(ledgersAt(60), [0]);
  assert.deepEqual(ledgersAt(61), [0]);
  assert.deepEqual(ledgersAt(62), [0]);
  assert.deepEqual(ledgersAt(59), []);
  assert.deepEqual(ledgersAt(66), []);
  // Above the staff: C, C# and D take the C ledger a staff space past the top line.
  assert.deepEqual(ledgersAt(72), [12]);
  assert.deepEqual(ledgersAt(74), [12]);
  // Below the staff: C, C# and D take the low C ledger, B and A none.
  assert.deepEqual(ledgersAt(48), [-12]);
  assert.deepEqual(ledgersAt(49), [-12]);
  assert.deepEqual(ledgersAt(50), [-12]);
  assert.deepEqual(ledgersAt(51), []);
  assert.deepEqual(ledgersAt(47), []);
});

test("quarterNoteScene's ledgers across C3-C5 are the C ledgers of C, C# and D only", () => {
  const notation = kite();
  for (let midi = 48; midi <= 72; midi++) {
    const pc = midi % 12;
    const expected = pc <= 2 ? [(Math.floor(midi / 12) - 5) * 12] : [];
    assert.deepEqual(quarterNoteScene(notation, midi).ledgers, expected, `MIDI ${midi}`);
  }
});
