import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePhrase, rhythmGraph } from "../../src/index.ts";

// The rhythm's timing alone: the graph drawn from it went in session 115.
const graphOf = (bars: string) => rhythmGraph(parsePhrase(`\\time 4/4 \\key c \\major ${bars}`));
/** The notes' spans as [start, end] rows. */
const spans = (bars: string) => graphOf(bars).notes.map((note) => [note.start, note.end]);

test("rhythmGraph gives each note's span in beats, two notes of one pitch as two", () => {
  const graph = graphOf("c'1");
  assert.equal(graph.beats, 4);
  assert.equal(graph.beatsPerBar, 4);
  assert.deepEqual(spans("c'1"), [[0, 4]]);
  assert.deepEqual(spans("c'2 c'2"), [[0, 2], [2, 4]]);
  assert.deepEqual(spans("c'8 d'8 e'2."), [[0, 0.5], [0.5, 1], [1, 4]]);
  assert.equal(graphOf("c'4 d'4 e'4 f'4 | g'4 a'4 b'4 c''4").beats, 8);
  assert.equal(rhythmGraph(parsePhrase("\\time 3/8 \\key c \\major c'8 d'8 e'8")).beats, 3);
});

test("rhythmGraph gives a rest nothing, and a tie lengthens the note before it", () => {
  assert.deepEqual(spans("r4 c'2 ~ c'4"), [[1, 4]]);
  assert.deepEqual(spans("r4 c'2 r4"), [[1, 3]]);
});

test("rhythmGraph gives a dotted note its dotted length", () => {
  assert.deepEqual(spans("c'4. d'8 e'2"), [[0, 1.5], [1.5, 2], [2, 4]]);
  assert.deepEqual(spans("r4. c'8 c'2"), [[1.5, 2], [2, 4]]);
});

test("rhythmGraph takes a tied note as one, the note it is tied to giving no span of its own", () => {
  assert.deepEqual(spans("c'2~ c'4 d'4"), [[0, 3], [3, 4]]);
  // Untied, the same notes are two.
  assert.deepEqual(spans("c'2 c'4 d'4"), [[0, 2], [2, 3], [3, 4]]);
});

test("rhythmGraph takes a note tied across the bar line as one, into the next bar", () => {
  assert.deepEqual(spans("c'2. c'4~ | c'2 d'2"), [[0, 3], [3, 6], [6, 8]]);
});

test("rhythmGraph gives each sixteenth its own span", () => {
  assert.deepEqual(spans("c'16 d'16 e'16 f'16 g'4 a'2"), [[0, 0.25], [0.25, 0.5], [0.5, 0.75], [0.75, 1], [1, 2], [2, 4]]);
});
