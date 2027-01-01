import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buttonDrawer, KITE_SEQUENCE, polygonDistance, staffHead, staffLine, touchLetters } from "../../src/instruments/touch.ts";
import { noteCombLayout } from "../../src/instruments/noteComb.ts";
import { loadNotation, type Notation } from "../../src/pack/notation.ts";
import { quarterNoteScene, resolveHead } from "../../src/notation/scene.ts";
import { majorKey } from "../../src/curriculum/key.ts";
import { PACKS } from "../packs.ts";

const notation = (id: string): Notation =>
  loadNotation(
    JSON.parse(readFileSync(join(import.meta.dirname, "..", "..", "fixtures", "packs", id, `${id}-config.json`), "utf8")),
  );
const C = majorKey("C");
/** The NoteComb at a 360-wide phone's column, whose hexagons the drawer draws. */
const COMB = noteCombLayout(360);
/** A pack's notation with every head black, so its twelve heads are not all different. */
const allBlack = (id: string): Notation => {
  const n = notation(id);
  for (const rule of n.noteheadRules) delete rule.apply.color;
  return n;
};
/** The twelve pitch classes' drawings in a face, C first. */
const drawings = (pack: string | Notation, face: "letters" | "heads", key = C) => {
  const draw = buttonDrawer(COMB, typeof pack === "string" ? notation(pack) : pack, face, key);
  return Array.from({ length: 12 }, (_, pc) => draw(pc));
};

test("polygonDistance is 0 inside a convex polygon and its distance to the nearest edge outside it", () => {
  const square = [
    { x: 0, y: 0 },
    { x: 2, y: 0 },
    { x: 2, y: 2 },
    { x: 0, y: 2 },
  ];
  assert.equal(polygonDistance(square, { x: 1, y: 1 }), 0);
  assert.equal(polygonDistance(square, { x: 3, y: 1 }), 1);
  assert.ok(Math.abs(polygonDistance(square, { x: 3, y: 3 }) - Math.SQRT2) < 1e-9);
});

test("buttonDrawer draws no two pitch classes alike in letters or large heads, in every bundled notation, and no staff line", () => {
  for (const id of PACKS) {
    for (const face of ["letters", "heads"] as const) {
      const drawn = drawings(id, face);
      assert.equal(new Set(drawn).size, 12, `${id}, ${face}`);
      for (const d of drawn) assert.ok(!d.includes("<line"), `${id}, ${face}`);
    }
  }
});

test("buttonDrawer's letters are on the pack's colours, filled for a solid head and outlined for a hollow one", () => {
  const n = notation("oval-4-369");
  for (const [pc, svg] of drawings("oval-4-369", "letters").entries()) {
    const head = resolveHead(n, pc, "crotchet");
    const colour = svg.match(/<path class="colour"[^>]*>/)![0];
    if (head.hollow) assert.match(colour, new RegExp(`fill="#ffffff" stroke="${head.color}"`), `${pc}`);
    else assert.match(colour, new RegExp(`fill="${head.color}"/>`), `${pc}`);
  }
});

test("buttonDrawer's letters take Kite's sequence for a pack whose heads have one colour", () => {
  const kite = notation("kite-4-369");
  assert.deepEqual(
    KITE_SEQUENCE.map(({ color, hollow }) => ({ color, hollow })),
    Array.from({ length: 12 }, (_, pc) => {
      const { color, hollow } = resolveHead(kite, pc, "crotchet");
      return { color, hollow };
    }),
    "Kite's sequence is Kite's own heads",
  );
  for (const [pc, svg] of drawings(allBlack("oval-3-3579"), "letters").entries()) {
    const { color, hollow } = KITE_SEQUENCE[pc];
    const colour = svg.match(/<path class="colour"[^>]*>/)![0];
    assert.match(colour, hollow ? new RegExp(`stroke="${color}"`) : new RegExp(`fill="${color}"/>`), `${pc}`);
  }
});

test("buttonDrawer's large heads carry no letter where the pack's twelve heads all differ, and one where they do not", () => {
  const letters = (pack: string | Notation) => drawings(pack, "heads").filter((svg) => svg.includes('class="letter"')).length;
  for (const id of PACKS) assert.equal(letters(id), 0, id);
  assert.equal(letters(allBlack("oval-4-369")), 12);
});

test("a hollow head on a hexagon, a large head or a staff's, is filled with its hexagon's face, never white", () => {
  for (const id of PACKS) {
    const n = notation(id);
    for (const [pc, large] of drawings(id, "heads").entries()) {
      const face = pc % 2 === 0 ? "#ececec" : "#f5f5f5";
      const { hollow } = resolveHead(n, pc, "crotchet");
      for (const svg of [large, staffHead(n, 60 + pc, 1, (s) => -s)]) {
        assert.equal(svg.includes(`fill="${face}"`), hollow, `${id}, ${pc}`);
        assert.ok(!svg.includes('fill="#ffffff"'), `${id}, ${pc}`);
      }
    }
  }
});

test("touchLetters spells once from the key: flats in F, sharps in G and C", () => {
  assert.equal(touchLetters(majorKey("F"))[10], "Bb");
  assert.equal(touchLetters(majorKey("G"))[10], "A#");
  assert.equal(touchLetters(majorKey("C"))[6], "F#");
  assert.equal(touchLetters(majorKey("Eb"))[1], "Db");
  assert.equal(touchLetters({ tonic: { step: "d", alter: 0 }, mode: "minor" })[10], "Bb");
  assert.match(drawings("kite-4-369", "letters", majorKey("F"))[10], />Bb<\/text>/);
});

test("staffHead draws a head's gap ledgers only, not its continued lines, on a face that draws the staff in every octave", () => {
  const kite = notation("kite-4-369");
  assert.deepEqual(quarterNoteScene(kite, 60).continuedLines, [-21, -18, -15]);
  assert.doesNotMatch(staffHead(kite, 60, 1, (s) => -s), /<line/);
  const oval48 = notation("oval-3-48");
  const ledgers = staffHead(oval48, 72, 1, (s) => -s).match(/<line class="ledger"/g) ?? [];
  assert.equal(ledgers.length, quarterNoteScene(oval48, 72).ledgers.length);
  assert.equal(ledgers.length, 1);
});

test("staffLine and staffHead draw the staff's lines 0.3 and its ledgers 0.6 semitones thick, as the score does in every pack", () => {
  // Oval-3-48's staff space is 4 semitones, not Kite's 3: the thickness is in semitones all the same.
  const oval48 = notation("oval-3-48");
  const width = (svg: string) => Number(svg.match(/stroke-width="([-\d.]+)"/)![1]);
  for (const u of [1, 5]) {
    assert.ok(Math.abs(width(staffLine(360, 0, u)) - 0.3 * u) < 1e-3, `a staff line at u ${u}`);
    const ledger = staffHead(oval48, 72, u, (s) => -s * u).match(/<line class="ledger"[^>]*>/)![0];
    assert.ok(Math.abs(width(ledger) - 0.6 * u) < 1e-3, `a ledger at u ${u}`);
  }
});
