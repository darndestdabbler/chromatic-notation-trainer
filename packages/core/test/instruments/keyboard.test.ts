import { test } from "node:test";
import assert from "node:assert/strict";
import { isBlackKey, KEY_COLOURS, keyboardSvg } from "../../src/instruments/keyboard.ts";

const C3_C6 = { lowest: 48, highest: 84 };

/** Each key the SVG draws: its pitch, its fill and its x. */
function keys(svg: string) {
  return [...svg.matchAll(/<rect data-midi="(\d+)" x="([-\d.]+)"[^>]*fill="([^"]+)"/g)].map((m) => ({
    midi: Number(m[1]),
    x: Number(m[2]),
    fill: m[3],
  }));
}

test("isBlackKey is true for the sharps and flats, in every octave", () => {
  const blacks = Array.from({ length: 12 }, (_, pc) => pc).filter((pc) => isBlackKey(60 + pc));
  assert.deepEqual(blacks, [1, 3, 6, 8, 10]);
  assert.equal(isBlackKey(61 - 36), true);
  assert.equal(isBlackKey(48), false);
});

test("keyboardSvg over C3-C6 draws 37 keys, 22 white and 15 black, each pitch once", () => {
  const drawn = keys(keyboardSvg(C3_C6, 60));
  assert.equal(drawn.length, 37);
  assert.deepEqual(
    drawn.map((k) => k.midi).sort((a, b) => a - b),
    Array.from({ length: 37 }, (_, i) => 48 + i),
  );
  assert.equal(drawn.filter((k) => !isBlackKey(k.midi)).length, 22);
  assert.equal(drawn.filter((k) => isBlackKey(k.midi)).length, 15);
});

test("keyboardSvg is one self-contained SVG with the black keys drawn over the white", () => {
  const svg = keyboardSvg(C3_C6, 60);
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="[^"]+">.*<\/svg>$/);
  const drawn = keys(svg);
  const firstBlack = drawn.findIndex((k) => isBlackKey(k.midi));
  assert.ok(drawn.slice(firstBlack).every((k) => isBlackKey(k.midi)));
});

test("keyboardSvg places each black key between its white neighbours", () => {
  const drawn = keys(keyboardSvg(C3_C6, 60));
  const x = (midi: number) => drawn.find((k) => k.midi === midi)!.x;
  assert.ok(x(48) < x(49) && x(49) < x(50));
  assert.ok(x(64) < x(65) && x(65) < x(66));
});

test("keyboardSvg presses exactly the asked key, white or black", () => {
  for (const key of [60, 61, 48, 84]) {
    const pressed = keys(keyboardSvg(C3_C6, key)).filter((k) => k.fill === KEY_COLOURS.pressed);
    assert.deepEqual(
      pressed.map((k) => k.midi),
      [key],
    );
  }
});

test("keyboardSvg throws a RangeError for a key outside the range", () => {
  for (const key of [47, 85]) {
    assert.throws(
      () => keyboardSvg(C3_C6, key),
      (e: unknown) => e instanceof RangeError && e.message.includes(String(key)),
    );
  }
});
