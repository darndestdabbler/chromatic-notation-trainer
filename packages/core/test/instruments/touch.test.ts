import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  KITE_SEQUENCE,
  SLICE_WINDOW,
  touchButtonAt,
  touchLayout,
  touchLetters,
  touchSvg,
  type TouchButton,
  type TouchFace,
} from "../../src/instruments/touch.ts";
import { loadNotation, type Notation } from "../../src/pack/notation.ts";
import { resolveHead } from "../../src/notation/scene.ts";
import { majorKey } from "../../src/curriculum/key.ts";

const BOX = { width: 640, height: 120 };
const C4_E5 = { lowest: 60, highest: 76 };

const close = (a: number, b: number) => Math.abs(a - b) < 1e-9;
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const even = (b: TouchButton) => b.midi % 2 === 0;

/** A row's buttons left to right, and the spaces between neighbours, each with the pitch after it. */
function spaces(row: TouchButton[]) {
  const sorted = [...row].sort((a, b) => a.x - b.x);
  return sorted.slice(1).map((b, i) => ({ before: b.midi, width: b.x - (sorted[i].x + sorted[i].width), left: sorted[i] }));
}

/** The rules every layout keeps, whatever its range. */
function assertLaidOut(buttons: TouchButton[], lowest: number, highest: number) {
  assert.deepEqual(
    buttons.map((b) => b.midi).sort((a, b) => a - b),
    range(lowest, highest),
  );
  const lower = buttons.filter(even);
  const upper = buttons.filter((b) => !even(b));
  assert.ok(lower.every((b) => close(b.y, lower[0].y)) && upper.every((b) => close(b.y, upper[0].y)));
  assert.ok(upper[0].y + upper[0].height < lower[0].y, "the odd semitones above the even ones");
  assert.ok(buttons.every((b) => close(b.width, buttons[0].width) && close(b.height, buttons[0].height)));
  for (const b of upper) {
    const below = buttons.find((e) => e.midi === b.midi - 1);
    if (below) assert.ok(close(b.x, below.x + b.width / 2), `${b.midi} half a button along from ${below.midi}`);
  }
  for (const row of [lower, upper]) {
    const gaps = spaces(row);
    const usual = gaps.find((g) => g.before % 12 > 1)!.width;
    assert.ok(usual > 0);
    for (const g of gaps) {
      const octave = g.before % 12 === 0 || g.before % 12 === 1;
      assert.ok(close(g.width, octave ? 4 * usual : usual), `the space before ${g.before}`);
    }
  }
}

test("touchLayout lays C4 to E5 out in nine columns, every pitch once, the even below and the odd above", () => {
  const buttons = touchLayout(C4_E5, BOX);
  assertLaidOut(buttons, 60, 76);
  const columns = new Set(buttons.filter(even).map((b) => b.x));
  assert.equal(columns.size, 9);
  assert.equal(buttons.filter((b) => !even(b)).length, 8);
});

test("touchLayout fits the buttons to the box, filling its width and its height", () => {
  const buttons = touchLayout(C4_E5, BOX);
  assert.ok(buttons.every((b) => b.x >= 0 && b.y >= 0 && b.x + b.width <= BOX.width + 1e-9 && b.y + b.height <= BOX.height + 1e-9));
  assert.ok(close(Math.min(...buttons.map((b) => b.x)), 0));
  assert.ok(close(Math.max(...buttons.map((b) => b.x + b.width)), BOX.width));
  assert.ok(close(Math.min(...buttons.map((b) => b.y)), 0));
  assert.ok(close(Math.max(...buttons.map((b) => b.y + b.height)), BOX.height));
});

test("touchLayout puts four times the usual space before each C and the C sharp over it", () => {
  const buttons = touchLayout({ lowest: 48, highest: 76 }, BOX);
  const lower = spaces(buttons.filter(even));
  const upper = spaces(buttons.filter((b) => !even(b)));
  const usual = lower.find((g) => g.before === 50)!.width;
  for (const c of [60, 72]) assert.ok(close(lower.find((g) => g.before === c)!.width, 4 * usual), `before ${c}`);
  for (const cis of [61, 73]) assert.ok(close(upper.find((g) => g.before === cis)!.width, 4 * usual), `before ${cis}`);
  assert.ok([...lower, ...upper].filter((g) => g.before % 12 > 1).every((g) => close(g.width, usual)));
});

test("touchLayout lays one octave and three octaves out the same way", () => {
  assertLaidOut(touchLayout({ lowest: 60, highest: 72 }, BOX), 60, 72);
  assertLaidOut(touchLayout({ lowest: 48, highest: 84 }, BOX), 48, 84);
  assertLaidOut(touchLayout({ lowest: 61, highest: 77 }, BOX), 61, 77);
});

test("touchLayout throws a RangeError for a range with no pitches", () => {
  assert.throws(() => touchLayout({ lowest: 72, highest: 60 }, BOX), RangeError);
});

test("touchButtonAt gives every point of a button its pitch", () => {
  const buttons = touchLayout(C4_E5, BOX);
  const inset = 0.01;
  for (const b of buttons) {
    for (const point of [
      { x: b.x + b.width / 2, y: b.y + b.height / 2 },
      { x: b.x + inset, y: b.y + inset },
      { x: b.x + b.width - inset, y: b.y + inset },
      { x: b.x + inset, y: b.y + b.height - inset },
      { x: b.x + b.width - inset, y: b.y + b.height - inset },
    ]) {
      assert.equal(touchButtonAt(buttons, point), b.midi, `${b.midi} at ${point.x},${point.y}`);
    }
  }
});

test("touchButtonAt gives no pitch for a point in a space or outside the buttons", () => {
  const buttons = touchLayout(C4_E5, BOX);
  for (const row of [buttons.filter(even), buttons.filter((b) => !even(b))]) {
    for (const g of spaces(row)) {
      const point = { x: g.left.x + g.left.width + g.width / 2, y: g.left.y + g.left.height / 2 };
      assert.equal(touchButtonAt(buttons, point), undefined, `the space before ${g.before}`);
    }
  }
  const upper = buttons.find((b) => !even(b))!;
  const lower = buttons.find(even)!;
  const between = (upper.y + upper.height + lower.y) / 2;
  for (const b of buttons.filter(even)) {
    assert.equal(touchButtonAt(buttons, { x: b.x + b.width / 2, y: between }), undefined, `between the rows at ${b.midi}`);
  }
  assert.equal(touchButtonAt(buttons, { x: -1, y: 1 }), undefined);
  assert.equal(touchButtonAt(buttons, { x: BOX.width + 1, y: BOX.height - 1 }), undefined);
});

// ---- The buttons drawn ------------------------------------------------------

const PACKS = ["kite-4-369", "oval-4-369", "oval-3-3579", "oval-3-48"];
const notation = (id: string): Notation =>
  loadNotation(
    JSON.parse(readFileSync(join(import.meta.dirname, "..", "..", "fixtures", "packs", id, `${id}-config.json`), "utf8")),
  );
const FACES: TouchFace[] = ["staff", "letters", "heads"];
const C = majorKey("C");
/** A twelve-semitone range, so each pitch class has one button. */
const OCTAVE = touchLayout({ lowest: 60, highest: 71 }, BOX);

/** Each button's drawing by its pitch, its id and place taken out. */
function drawings(svg: string): Map<number, string> {
  return new Map(
    [...svg.matchAll(/<g id="touch-(\d+)" transform="translate\([^)]*\)">(.*?)<\/g>(?=<g id="touch-|<\/svg>)/g)].map(
      (m) => [Number(m[1]), m[2]],
    ),
  );
}

test("touchSvg draws every button once, in one self-contained SVG", () => {
  for (const face of FACES) {
    const svg = touchSvg(touchLayout(C4_E5, BOX), notation("kite-4-369"), face, { key: C });
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="[^"]+">.*<\/svg>$/);
    assert.deepEqual([...drawings(svg).keys()], range(60, 76), face);
  }
});

test("touchSvg draws no two pitch classes' buttons alike, in every face and every bundled notation", () => {
  for (const id of PACKS) {
    for (const face of FACES) {
      const drawn = [...drawings(touchSvg(OCTAVE, notation(id), face, { key: C })).values()];
      assert.equal(new Set(drawn).size, 12, `${id}, ${face}`);
    }
  }
});

test("touchSvg draws each slice with the staff's own lines, the same in every octave", () => {
  for (const id of PACKS) {
    const n = notation(id);
    const pattern = n.staff.semitonePattern.map((s) => ((s % 12) + 12) % 12);
    const buttons = touchLayout({ lowest: 48, highest: 83 }, BOX);
    const drawn = drawings(touchSvg(buttons, n, "staff", { key: C }));
    const [below, above] = SLICE_WINDOW;
    const perSemitone = buttons[0].height / (above - below);
    for (const [midi, svg] of drawn) {
      // The slice's semitones, from its lowest (C or F sharp), the window's top at the button's top.
      const base = midi % 12 < 6 ? 0 : 6;
      const lines = [...svg.matchAll(/<line class="line" x1="[^"]+" y1="([-\d.]+)"/g)].map((m) =>
        Math.round(base + above - Number(m[1]) / perSemitone),
      );
      const expected: number[] = [];
      for (let s = base + below + 1; s < base + above; s++) if (pattern.includes(((s % 12) + 12) % 12)) expected.push(s);
      assert.deepEqual(
        lines.sort((a, b) => a - b),
        expected,
        `${id}, ${midi}`,
      );
      assert.equal(svg, drawn.get((midi % 12) + 60), `${id}: ${midi} as its pitch class in C4's octave`);
    }
  }
});

test("touchSvg's letters are on the pack's colours, filled for a solid head and outlined for a hollow one", () => {
  const n = notation("oval-4-369");
  const drawn = drawings(touchSvg(OCTAVE, n, "letters", { key: C }));
  for (const [midi, svg] of drawn) {
    const head = resolveHead(n, midi % 12, "crotchet");
    const colour = svg.match(/<rect class="colour"[^>]*>/)![0];
    if (head.hollow) assert.match(colour, new RegExp(`fill="#ffffff" stroke="${head.color}"`), `${midi}`);
    else assert.match(colour, new RegExp(`fill="${head.color}"/>`), `${midi}`);
  }
});

test("touchSvg's letters take Kite's sequence for a pack whose heads have one colour", () => {
  const kite = notation("kite-4-369");
  assert.deepEqual(
    KITE_SEQUENCE.map(({ color, hollow }) => ({ color, hollow })),
    Array.from({ length: 12 }, (_, pc) => {
      const { color, hollow } = resolveHead(kite, pc, "crotchet");
      return { color, hollow };
    }),
    "Kite's sequence is Kite's own heads",
  );
  const drawn = drawings(touchSvg(OCTAVE, notation("oval-3-3579"), "letters", { key: C }));
  for (const [midi, svg] of drawn) {
    const { color, hollow } = KITE_SEQUENCE[midi % 12];
    const colour = svg.match(/<rect class="colour"[^>]*>/)![0];
    assert.match(colour, hollow ? new RegExp(`stroke="${color}"`) : new RegExp(`fill="${color}"/>`), `${midi}`);
  }
});

test("touchSvg's large heads carry no letter where the pack's twelve heads all differ, and one where they do not", () => {
  const letters = (id: string) =>
    [...drawings(touchSvg(OCTAVE, notation(id), "heads", { key: C })).values()].filter((svg) => svg.includes('class="letter"'))
      .length;
  assert.equal(letters("kite-4-369"), 0);
  assert.equal(letters("oval-4-369"), 12);
});

test("touchLetters spells once from the key: flats in F, sharps in G and C", () => {
  assert.equal(touchLetters(majorKey("F"))[10], "Bb");
  assert.equal(touchLetters(majorKey("G"))[10], "A#");
  assert.equal(touchLetters(majorKey("C"))[6], "F#");
  assert.equal(touchLetters(majorKey("Eb"))[1], "Db");
  assert.equal(touchLetters({ tonic: { step: "d", alter: 0 }, mode: "minor" })[10], "Bb");
  const drawn = drawings(touchSvg(OCTAVE, notation("kite-4-369"), "letters", { key: majorKey("F") }));
  assert.match(drawn.get(70)!, />Bb<\/text>/);
});

test("touchSvg draws a pressed and a hinted button apart from a plain one, and changes no other button", () => {
  for (const face of FACES) {
    const n = notation("oval-4-369");
    const plain = drawings(touchSvg(OCTAVE, n, face, { key: C }));
    const pressed = drawings(touchSvg(OCTAVE, n, face, { key: C, pressed: [64] }));
    const hinted = drawings(touchSvg(OCTAVE, n, face, { key: C, hint: 64 }));
    assert.notEqual(pressed.get(64), plain.get(64), face);
    assert.notEqual(hinted.get(64), plain.get(64), face);
    assert.notEqual(hinted.get(64), pressed.get(64), face);
    for (const midi of plain.keys()) {
      if (midi === 64) continue;
      assert.equal(pressed.get(midi), plain.get(midi), `${face}, ${midi}`);
      assert.equal(hinted.get(midi), plain.get(midi), `${face}, ${midi}`);
    }
  }
});
