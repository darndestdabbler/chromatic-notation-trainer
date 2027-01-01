import { test } from "node:test";
import assert from "node:assert/strict";
import { holesSvg, isFingering, MARK_COLOUR } from "../../src/index.ts";

const HOLES = ["thumb", "1", "2", "3", "4", "5", "6a", "6b", "7a", "7b"];

/** Each hole an SVG draws, by its name, and whether it is filled blue. */
function holes(svg: string): Record<string, boolean> {
  return Object.fromEntries(
    [...svg.matchAll(/<circle id="hole-([^"]+)"[^>]*fill="([^"]+)"/g)].map((m) => [m[1], m[2] === MARK_COLOUR]),
  );
}

/** Which holes an SVG draws covered, in the order HOLES names them. */
const covered = (svg: string) => HOLES.filter((name) => holes(svg)[name]);

test("holesSvg draws the thumb hole, holes 1 to 5 and the double holes 6 and 7, each once", () => {
  const svg = holesSvg("oooooooo");
  assert.deepEqual(Object.keys(holes(svg)).sort(), [...HOLES].sort());
  for (const name of HOLES) assert.equal(svg.split(`id="hole-${name}"`).length, 2, name);
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 328 52">/);
});

test("holesSvg draws the thumb hole dashed, as it is behind", () => {
  assert.match(holesSvg(), /<circle id="hole-thumb"[^>]*stroke-dasharray=/);
});

test("holesSvg with no fingering draws every hole open, the picture otherwise as with one", () => {
  const svg = holesSvg();
  assert.deepEqual(covered(svg), []);
  assert.equal(svg, holesSvg("oooooooo"));
});

test("holesSvg covers the holes a fingering covers: low C all, G4 the thumb and 1 to 3", () => {
  assert.deepEqual(covered(holesSvg("xxxxxxxx")), HOLES);
  assert.deepEqual(covered(holesSvg("xxxxoooo")), ["thumb", "1", "2", "3"]);
});

test("holesSvg draws a pinched thumb open with its lower half blue, and no half with the thumb closed or open", () => {
  const svg = holesSvg("hxxxxxoo");
  assert.equal(holes(svg).thumb, false);
  const half = svg.match(/<path id="hole-thumb-half" d="M([\d.]+),26 A[^"]*"[^>]*fill="([^"]+)"/);
  assert.ok(half, "the thumb's half drawn");
  assert.equal(half[2], MARK_COLOUR);
  // The arc swept below the centre line: the lower half.
  assert.match(svg, /id="hole-thumb-half" d="M83\.5,26 A8\.5,8\.5 0 0 0 100\.5,26 Z"/);
  assert.deepEqual(covered(svg), ["1", "2", "3", "4", "5"]);
  for (const fingering of ["xxxxxxoo", "oxxooooo"]) assert.doesNotMatch(holesSvg(fingering), /hole-thumb-half/);
});

test("holesSvg draws a half-covered double hole as its lower small hole blue and its upper white", () => {
  // C#4: hole 7 half covered; D#4: hole 6.
  assert.deepEqual(covered(holesSvg("xxxxxxxh")), ["thumb", "1", "2", "3", "4", "5", "6a", "6b", "7a"]);
  assert.deepEqual(covered(holesSvg("xxxxxxho")), ["thumb", "1", "2", "3", "4", "5", "6a"]);
  const svg = holesSvg("xxxxxxxh");
  const y = (name: string) => Number(svg.match(new RegExp(`id="hole-${name}"[^>]*cy="([\\d.]+)"`))![1]);
  assert.ok(y("7a") > y("7b"), "7a is the lower of the pair");
});

test("isFingering takes eight letters of x, o and h, an h only on the thumb or holes 6 and 7", () => {
  for (const good of ["xxxxxxxx", "oooooooo", "hxxxxxoo", "xxxxxxhh"]) assert.equal(isFingering(good), true, good);
  for (const bad of ["xxxxxxx", "xxxxxxxxx", "xxxxxxxy", "XXXXXXXX", "xhxxxxxx", "xxxxxhxx", 8, undefined]) {
    assert.equal(isFingering(bad), false, String(bad));
  }
});

test("holesSvg refuses a malformed fingering with a RangeError", () => {
  for (const bad of ["xxxx", "xxxxxxxz", "xxhxxxxx"]) assert.throws(() => holesSvg(bad), RangeError, bad);
});

test("holesSvg carries no data- attribute, which React on the web would warn of", () => {
  for (const fingering of [undefined, "hxxxxxoo", "xxxxxxxh"]) assert.doesNotMatch(holesSvg(fingering), /\sdata-/);
});
