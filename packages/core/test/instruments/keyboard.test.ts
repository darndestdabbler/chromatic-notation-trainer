import { test } from "node:test";
import assert from "node:assert/strict";
import { isBlackKey, KEY_COLOURS, keyboardSvg, PRESSED_STROKE } from "../../src/instruments/keyboard.ts";

const C3_C6 = { lowest: 48, highest: 84 };
const C3_C5 = { lowest: 48, highest: 72 };

/** Each key the SVG draws: its pitch, its x, its fill and its stroke width. */
function keys(svg: string) {
  return [...svg.matchAll(/<rect id="key-(\d+)" x="([-\d.]+)"[^>]*fill="([^"]+)"[^>]*stroke-width="([\d.]+)"/g)].map(
    (m) => ({ midi: Number(m[1]), x: Number(m[2]), fill: m[3], stroke: Number(m[4]) }),
  );
}

/** Each name the SVG writes under a key: its text and its x. */
function names(svg: string) {
  return [...svg.matchAll(/<text x="([-\d.]+)"[^>]*>([^<]+)<\/text>/g)].map((m) => ({ x: Number(m[1]), text: m[2] }));
}

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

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
    range(48, 84),
  );
  assert.equal(drawn.filter((k) => !isBlackKey(k.midi)).length, 22);
  assert.equal(drawn.filter((k) => isBlackKey(k.midi)).length, 15);
});

test("keyboardSvg over C3-C5, series 1's range, draws two octaves and the top C", () => {
  const drawn = keys(keyboardSvg(C3_C5, 60)).map((k) => k.midi);
  assert.deepEqual(
    drawn.sort((a, b) => a - b),
    range(48, 72),
  );
});

test("keyboardSvg widens a span to whole octaves, from the C below to the C above", () => {
  const drawn = keys(keyboardSvg({ lowest: 50, highest: 70 }, 60)).map((k) => k.midi);
  assert.equal(drawn.length, 25);
  assert.deepEqual(
    drawn.sort((a, b) => a - b),
    range(48, 72),
  );
});

test("keyboardSvg names each C under its key, in order: C3, C4, C5", () => {
  const svg = keyboardSvg(C3_C5, 60);
  const written = names(svg);
  assert.deepEqual(
    written.map((n) => n.text),
    ["C3", "C4", "C5"],
  );
  const drawn = keys(svg);
  for (const [i, midi] of [48, 60, 72].entries()) {
    const key = drawn.find((k) => k.midi === midi)!;
    assert.ok(written[i].x > key.x && written[i].x < key.x + 20, `C at ${midi}`);
  }
  const [, y, , height] = svg.match(/viewBox="([^"]+)"/)![1].split(" ").map(Number);
  const nameY = Number(svg.match(/<text x="[^"]+" y="([\d.]+)"/)![1]);
  assert.ok(nameY > 48 && nameY <= y + height, "the names sit under the keys, inside the picture");
});

test("keyboardSvg draws the keys at 60% of their old height, a black key shorter than a white, the names their size", () => {
  const svg = keyboardSvg(C3_C5, 60);
  const heights = [...svg.matchAll(/<rect id="key-(\d+)"[^>]* height="([\d.]+)"/g)].map((m) => ({
    black: isBlackKey(Number(m[1])),
    height: Number(m[2]),
  }));
  // 80 and 50 until session 38.
  assert.ok(heights.filter((k) => !k.black).every((k) => k.height === 48));
  assert.ok(heights.filter((k) => k.black).every((k) => k.height === 30));
  const sizes = [...svg.matchAll(/<text [^>]*font-size="([\d.]+)"/g)].map((m) => Number(m[1]));
  assert.deepEqual(sizes, [10, 10, 10]);
  // The picture: the white keys, the names' row under them and the margins.
  const height = Number(svg.match(/viewBox="([^"]+)"/)![1].split(" ")[3]);
  assert.ok(height > 48 + 10 && height < 80, `${height} high`);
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

test("keyboardSvg marks the pressed key, white or black, with the pressed fill and a heavier outline", () => {
  for (const key of [60, 61]) {
    const drawn = keys(keyboardSvg(C3_C5, key));
    const pressed = drawn.filter((k) => k.midi === key);
    assert.deepEqual(pressed, [{ ...pressed[0], fill: KEY_COLOURS.pressed, stroke: PRESSED_STROKE }]);
    for (const k of drawn.filter((k) => k.midi !== key)) {
      assert.equal(k.fill, isBlackKey(k.midi) ? KEY_COLOURS.black : KEY_COLOURS.white, `key ${k.midi}`);
      assert.ok(k.stroke < PRESSED_STROKE, `key ${k.midi}`);
    }
  }
});

test("keyboardSvg presses exactly the asked key, at either end of the range too", () => {
  for (const key of [48, 84]) {
    const pressed = keys(keyboardSvg(C3_C6, key)).filter((k) => k.fill === KEY_COLOURS.pressed);
    assert.deepEqual(
      pressed.map((k) => k.midi),
      [key],
    );
  }
});

test("keyboardSvg with no key presses none, the keyboard otherwise as with one", () => {
  const svg = keyboardSvg(C3_C5);
  const drawn = keys(svg);
  assert.equal(drawn.length, keys(keyboardSvg(C3_C5, 60)).length);
  for (const k of drawn) {
    assert.equal(k.fill, isBlackKey(k.midi) ? KEY_COLOURS.black : KEY_COLOURS.white, `key ${k.midi}`);
    assert.ok(k.stroke < PRESSED_STROKE, `key ${k.midi}`);
  }
  const viewBox = (s: string) => s.match(/viewBox="([^"]+)"/)![1];
  assert.equal(viewBox(svg), viewBox(keyboardSvg(C3_C5, 60)));
  assert.deepEqual(names(svg), names(keyboardSvg(C3_C5, 60)));
});

test("keyboardSvg throws a RangeError for a key outside the range", () => {
  for (const key of [47, 85]) {
    assert.throws(
      () => keyboardSvg(C3_C6, key),
      (e: unknown) => e instanceof RangeError && e.message.includes(String(key)),
    );
  }
});
