import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  GUIANO_STRINGS,
  guianoAt,
  guianoLayout,
  guianoSvg,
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

// ---- The guiano -------------------------------------------------------------

/** A 360-wide phone's box for the guiano, less its padding. */
const PHONE = { width: 328, height: 256 };
const cells = (g: ReturnType<typeof guianoLayout>) => [...g.buttons, ...g.strings];

test("guianoLayout gives every button and string of the default at least 48 points each way, inside the box", () => {
  const guiano = guianoLayout(PHONE);
  assert.equal(guiano.buttons.length, 12);
  assert.equal(guiano.strings.length, GUIANO_STRINGS.length);
  for (const c of cells(guiano)) {
    assert.ok(c.width >= 48 && c.height >= 48, `${c.width} by ${c.height}`);
    assert.ok(c.x >= 0 && c.y >= 0 && c.x + c.width <= PHONE.width + 1e-9 && c.y + c.height <= PHONE.height + 1e-9);
  }
  const right = Math.max(...cells(guiano).map((c) => c.x + c.width));
  const bottom = Math.max(...cells(guiano).map((c) => c.y + c.height));
  assert.ok(close(right, PHONE.width) && close(bottom, PHONE.height), "the guiano fills the box");
});

test("guianoLayout puts C C# D along the bottom row and A A# B along the top, the strings to the right", () => {
  const guiano = guianoLayout(PHONE);
  const rows = new Map<number, number[]>();
  for (const b of [...guiano.buttons].sort((a, b) => a.x - b.x)) rows.set(b.y, [...(rows.get(b.y) ?? []), b.pitchClass]);
  const topToBottom = [...rows.entries()].sort(([a], [b]) => a - b).map(([, pcs]) => pcs);
  assert.deepEqual(topToBottom, [
    [9, 10, 11],
    [6, 7, 8],
    [3, 4, 5],
    [0, 1, 2],
  ]);
  const gridRight = Math.max(...guiano.buttons.map((b) => b.x + b.width));
  assert.ok(guiano.strings.every((s) => s.x > gridRight));
});

test("guianoLayout's strings run C3, C4, C5 bottom to top by default, and C2 to C5 when four are given", () => {
  const bottomToTop = (strings: number[]) =>
    [...guianoLayout(PHONE, strings).strings].sort((a, b) => b.y - a.y).map((s) => s.lowest);
  assert.deepEqual(bottomToTop([...GUIANO_STRINGS]), [48, 60, 72]);
  assert.deepEqual(bottomToTop([36, 48, 60, 72]), [36, 48, 60, 72]);
});

test("guianoAt gives every point of a button its pitch class and of a string its C", () => {
  const guiano = guianoLayout(PHONE);
  const inset = 0.01;
  for (const c of cells(guiano)) {
    const expected = "pitchClass" in c ? { pitchClass: c.pitchClass } : { string: c.lowest };
    for (const point of [
      { x: c.x + c.width / 2, y: c.y + c.height / 2 },
      { x: c.x + inset, y: c.y + inset },
      { x: c.x + c.width - inset, y: c.y + inset },
      { x: c.x + inset, y: c.y + c.height - inset },
      { x: c.x + c.width - inset, y: c.y + c.height - inset },
    ]) {
      assert.deepEqual(guianoAt(guiano, point), expected, `${JSON.stringify(expected)} at ${point.x},${point.y}`);
    }
  }
});

test("guianoAt gives nothing for a point in a space or outside the guiano", () => {
  const guiano = guianoLayout(PHONE);
  const button = (pc: number) => guiano.buttons.find((b) => b.pitchClass === pc)!;
  const [c, cSharp, dSharp] = [button(0), button(1), button(3)];
  const spaces = [
    { x: (c.x + c.width + cSharp.x) / 2, y: c.y + c.height / 2 }, // between two buttons in a row
    { x: c.x + c.width / 2, y: (dSharp.y + dSharp.height + c.y) / 2 }, // between two rows
    { x: (button(2).x + button(2).width + guiano.strings[0].x) / 2, y: c.y + c.height / 2 }, // before the strings
    { x: guiano.strings[0].x + 1, y: (guiano.strings[1].y + guiano.strings[1].height + guiano.strings[0].y) / 2 },
    { x: -1, y: 1 },
    { x: PHONE.width + 1, y: 1 },
  ];
  for (const point of spaces) assert.equal(guianoAt(guiano, point), undefined, `${point.x},${point.y}`);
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

// ---- The guiano drawn -------------------------------------------------------

const GUIANO = guianoLayout(PHONE);

/** Each of the guiano's drawings by its id (a pitch class, or string-<its C>), its id and place taken out. */
function guianoDrawings(svg: string): Map<string, string> {
  return new Map(
    [...svg.matchAll(/<g id="guiano-([\w-]+)" transform="translate\([^)]*\)">(.*?)<\/g>(?=<g id="guiano-|<\/svg>)/g)].map(
      (m) => [m[1], m[2]],
    ),
  );
}

test("guianoSvg draws every button and string once, no two buttons alike, in every face and every bundled notation", () => {
  for (const id of PACKS) {
    for (const face of FACES) {
      const drawn = guianoDrawings(guianoSvg(GUIANO, notation(id), face, { key: C }));
      assert.deepEqual([...drawn.keys()].sort(), [...range(0, 11).map(String), "string-48", "string-60", "string-72"].sort());
      const buttons = range(0, 11).map((pc) => drawn.get(String(pc)));
      assert.equal(new Set(buttons).size, 12, `${id}, ${face}`);
    }
  }
});

test("guianoSvg draws a button as touchSvg draws one of its pitch class and size", () => {
  const n = notation("oval-4-369");
  const g = GUIANO.buttons[7];
  for (const face of FACES) {
    const touch = touchSvg([{ midi: 67, x: 0, y: 0, width: g.width, height: g.height }], n, face, { key: C });
    const one = drawings(touch).get(67)!.replaceAll("touch-button", "guiano-button");
    assert.equal(guianoDrawings(guianoSvg(GUIANO, n, face, { key: C })).get("7"), one, face);
  }
});

test("guianoSvg names the strings by their octaves, C3–B3, C4–B4 and C5–B5", () => {
  const drawn = guianoDrawings(guianoSvg(GUIANO, notation("kite-4-369"), "staff", { key: C }));
  for (const [c, name] of [
    [48, "C3–B3"],
    [60, "C4–B4"],
    [72, "C5–B5"],
  ] as const) {
    assert.match(drawn.get(`string-${c}`)!, new RegExp(`<text[^>]*>${name}</text>`));
    assert.match(drawn.get(`string-${c}`)!, /<line class="string"/);
  }
});

test("guianoSvg's hint rings its pitch class's button and its octave's string, and its button only outside the strings", () => {
  for (const id of PACKS) {
    const ringed = (hint: number) =>
      [...guianoDrawings(guianoSvg(GUIANO, notation(id), "staff", { key: C, hint })).entries()]
        .filter(([, d]) => d.includes('class="hint"'))
        .map(([key]) => key)
        .sort();
    assert.deepEqual(ringed(67), ["7", "string-60"], id);
    assert.deepEqual(ringed(84), ["0"], id);
    assert.deepEqual(ringed(47), ["11"], id);
  }
});

test("guianoSvg draws a pressed button and a pressed string apart from plain ones, and changes nothing else", () => {
  for (const id of PACKS) {
    for (const face of FACES) {
      const plain = guianoDrawings(guianoSvg(GUIANO, notation(id), face, { key: C }));
      const pressed = guianoDrawings(
        guianoSvg(GUIANO, notation(id), face, { key: C, pressed: { pitchClasses: [4], strings: [60] } }),
      );
      for (const [key, drawing] of plain) {
        if (key === "4" || key === "string-60") assert.notEqual(pressed.get(key), drawing, `${id}, ${face}, ${key}`);
        else assert.equal(pressed.get(key), drawing, `${id}, ${face}, ${key}`);
      }
    }
  }
});
