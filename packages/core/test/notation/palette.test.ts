import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { colourblindSafe, loadNotation, OKABE_ITO, type Notation } from "../../src/index.ts";

const kite = (): Notation =>
  loadNotation(
    JSON.parse(readFileSync(join(import.meta.dirname, "..", "..", "fixtures", "kite-4-369-config.json"), "utf8")),
  );

const colours = (notation: Notation) => notation.noteheadRules.map((rule) => rule.apply.color);

/** The Kite notation with its colour rules replaced by these colours, one rule each. */
function withColours(...list: string[]): Notation {
  const notation = kite();
  const rules = list.map((color, i) => ({
    name: `colour ${i}`,
    priority: -100 + i,
    match: { pitchClasses: [i] as number[], durations: "all" as const },
    apply: { color },
  }));
  return { ...notation, noteheadRules: [...rules, ...notation.noteheadRules.filter((r) => !r.apply.color)] };
}

test("colourblindSafe maps Kite's sky blue and rose onto the nearest Okabe-Ito colours", () => {
  const notation = kite();
  assert.deepEqual(colours(notation).filter(Boolean), ["#50b4e9", "#cc79a7"]);
  assert.deepEqual(colours(colourblindSafe(notation)).filter(Boolean), ["#56b4e9", "#cc79a7"]);
});

test("colourblindSafe gives distinct colours distinct Okabe-Ito colours, in priority order", () => {
  const safe = colourblindSafe(withColours("#ff0000", "#00ff00", "#0000ff", "#ff8000"));
  assert.deepEqual(colours(safe), ["#d55e00", "#009e73", "#0072b2", "#e69f00", undefined, undefined, undefined]);
});

test("colourblindSafe gives one colour spelt two ways one Okabe-Ito colour", () => {
  const safe = colourblindSafe(withColours("#ff0000", "#F00", "#00ff00"));
  assert.deepEqual(colours(safe).slice(0, 3), ["#d55e00", "#d55e00", "#009e73"]);
});

test("colourblindSafe keeps black, a colour it cannot read, and the same colour on two rules alike", () => {
  const safe = colourblindSafe(withColours("#000000", "#000", "red", "#50b4e9", "#50b4e9"));
  assert.deepEqual(colours(safe).slice(0, 5), ["#000000", "#000000", "red", "#56b4e9", "#56b4e9"]);
});

test("colourblindSafe reuses the nearest colour once every Okabe-Ito colour is taken", () => {
  const safe = colourblindSafe(withColours(...OKABE_ITO, "#57b5ea"));
  assert.deepEqual(colours(safe).slice(0, 8), [...OKABE_ITO, "#56b4e9"]);
});

test("colourblindSafe changes nothing but colours and does not mutate its input", () => {
  const notation = kite();
  const before = structuredClone(notation);
  const safe = colourblindSafe(notation);
  assert.deepEqual(notation, before);
  assert.equal(safe.staff, notation.staff);
  assert.equal(safe.shapes, notation.shapes);
  assert.deepEqual(
    safe.noteheadRules.map(({ apply: { color, ...apply }, ...rule }) => ({ ...rule, apply })),
    notation.noteheadRules.map(({ apply: { color, ...apply }, ...rule }) => ({ ...rule, apply })),
  );
});
