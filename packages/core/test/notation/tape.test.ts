import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { loadNotation, parsePhrase, phraseScene, phraseSceneToSvg, tape } from "../../src/index.ts";

const notation = loadNotation(
  JSON.parse(readFileSync(join(import.meta.dirname, "..", "..", "fixtures", "kite-4-369-config.json"), "utf8")),
);

/** Several bars, with rests, a dotted note and a bar where sixteenths have widened their places. */
const phrase = parsePhrase("c'4 r4 d'8 e'8 f'4 | g'4. a'8 b'2 | c''16 d''16 e''16 f''16 g''4 a''2 | r1");

test("tape: the x at each onset is its head's or its rest's", () => {
  const t = tape(notation, phrase);
  assert.ok(t.line.onsets.length > 0);
  for (const onset of t.line.onsets) {
    const drawn = [...t.line.heads, ...t.line.rests].filter((h) => Math.abs(h.x - onset.x) < 1e-9);
    assert.ok(drawn.length > 0, `a head or rest at the onset at beat ${onset.beat}`);
    assert.equal(t.x(onset.beat), onset.x, `beat ${onset.beat}`);
  }
});

test("tape: the line is the phrase's on one line, with its clef and key signature", () => {
  const t = tape(notation, phrase, 0.8);
  assert.deepEqual(t.line, phraseScene(notation, phrase, Infinity, 0.8, { signature: true }).lines[0]);
  assert.equal(t.beats, 16);
});

test("tape: its stems stand at the place asked for and its hollow heads take the surface's colour", () => {
  const t = tape(notation, phrase, 1, { stemPlace: "side", surface: "#f2f2f2" });
  const side = phraseScene(notation, phrase, Infinity, 1, { signature: true, stemPlace: "side" });
  assert.deepEqual(t.line, side.lines[0]);
  assert.notDeepEqual(t.line, tape(notation, phrase).line);
  assert.equal(t.svg, phraseSceneToSvg(side, notation, "#f2f2f2"));
  assert.ok(t.svg.includes('fill="#f2f2f2"') && !t.svg.includes('fill="#ffffff"'));
});

test("tape: the x never falls as the beat rises, across bar lines and across widened sixteenths", () => {
  const t = tape(notation, phrase);
  // The sixteenths' bar is widened: its onsets do not stand apart by their time alone.
  const third = t.line.onsets.filter((o) => o.bar === 2);
  const gaps = third.slice(1).map((o, i) => (o.x - third[i].x) / (o.beat - third[i].beat));
  assert.ok(Math.max(...gaps) - Math.min(...gaps) > 1e-6, "the sixteenths have widened their places");
  let last = -Infinity;
  for (let beat = -1; beat <= t.beats + 1; beat += 1 / 64) {
    const x = t.x(beat);
    assert.ok(x >= last, `beat ${beat}: ${x} after ${last}`);
    last = x;
  }
  for (const barLine of t.line.barLines.slice(0, -1)) {
    assert.ok(t.line.onsets.some((o) => o.x < barLine) && t.line.onsets.some((o) => o.x > barLine));
  }
});

test("tape: the x at the phrase's end is the last bar line, held past it and before the start", () => {
  const t = tape(notation, phrase);
  assert.equal(t.x(t.beats), t.line.barLines.at(-1));
  assert.equal(t.x(t.beats + 3), t.line.barLines.at(-1));
  assert.equal(t.x(-2), t.line.onsets[0].x);
});

test("tape: the drawing is the same at every beat, with no band in it", () => {
  const t = tape(notation, phrase);
  const before = t.svg;
  for (let beat = 0; beat <= t.beats; beat += 0.25) t.x(beat);
  assert.equal(t.svg, before);
  assert.equal(tape(notation, phrase).svg, before);
  // The lit band the app draws behind a note's heads is a translucent rect; the line has none.
  assert.ok(!before.includes("fill-opacity"), "no lit band");
});
