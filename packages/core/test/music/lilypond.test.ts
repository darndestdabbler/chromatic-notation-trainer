import { test } from "node:test";
import assert from "node:assert/strict";
import { LilyPondError, parsePhrase, printPhrase } from "../../src/index.ts";
import { badTokens, phrases, respellings, subsetOnly } from "./phrases.ts";

const canonical = [...phrases.map((p) => p.text), ...subsetOnly, ...respellings.map(([, c]) => c)];

test("printPhrase(parsePhrase(s)) is s for every canonical phrase", () => {
  for (const text of canonical) assert.equal(printPhrase(parsePhrase(text)), text);
});

test("printPhrase writes each respelling in its canonical form", () => {
  for (const [text, expected] of respellings) assert.equal(printPhrase(parsePhrase(text)), expected, JSON.stringify(text));
});

test("parsePhrase(printPhrase(p)) is p", () => {
  for (const text of [...canonical, ...respellings.map(([t]) => t)]) {
    const phrase = parsePhrase(text);
    assert.deepEqual(parsePhrase(printPhrase(phrase)), phrase, JSON.stringify(text));
  }
});

test("parsePhrase reads pitches, durations, ties, rests, time and key", () => {
  const phrase = parsePhrase("\\time 2/4 \\key bes \\minor r8. fis'16~ fis'4 | ees,2");
  assert.deepEqual(phrase.time, { beats: 2, beatUnit: 4 });
  assert.deepEqual(phrase.key, { tonic: { step: "b", alter: -1 }, mode: "minor" });
  assert.deepEqual(phrase.bars, [
    [
      { pitch: null, base: 8, dots: 1, tie: false },
      { pitch: { step: "f", alter: 1, octave: 1 }, base: 16, dots: 0, tie: true },
      { pitch: { step: "f", alter: 1, octave: 1 }, base: 4, dots: 0, tie: false },
    ],
    [{ pitch: { step: "e", alter: -1, octave: -1 }, base: 2, dots: 0, tie: false }],
  ]);
});

test("parsePhrase names the token outside the subset, and where it starts", () => {
  for (const { text, token } of badTokens) {
    assert.throws(
      () => parsePhrase(text),
      (e: unknown) => e instanceof LilyPondError && e.token === token && text.slice(e.offset).startsWith(token),
      JSON.stringify(text),
    );
  }
  assert.throws(() => parsePhrase("c'4 d'4 | e'1"), { offset: 8, message: /bar 1 is short/ });
});
