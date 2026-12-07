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
  touchLetters,
  type TouchFace,
} from "../../src/instruments/touch.ts";
import { loadNotation, type Notation } from "../../src/pack/notation.ts";
import { resolveHead } from "../../src/notation/scene.ts";
import { majorKey } from "../../src/curriculum/key.ts";

const close = (a: number, b: number) => Math.abs(a - b) < 1e-9;
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

// ---- The guiano laid out ----------------------------------------------------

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

// ---- The guiano drawn -------------------------------------------------------

const PACKS = ["kite-4-369", "oval-4-369", "oval-3-3579", "oval-3-48"];
const notation = (id: string): Notation =>
  loadNotation(
    JSON.parse(readFileSync(join(import.meta.dirname, "..", "..", "fixtures", "packs", id, `${id}-config.json`), "utf8")),
  );
const FACES: TouchFace[] = ["staff", "letters", "heads"];
const C = majorKey("C");
const GUIANO = guianoLayout(PHONE);

/** Each of the guiano's drawings by its id (a pitch class, or string-<its C>), its id and place taken out. */
function guianoDrawings(svg: string): Map<string, string> {
  return new Map(
    [...svg.matchAll(/<g id="guiano-([\w-]+)" transform="translate\([^)]*\)">(.*?)<\/g>(?=<g id="guiano-|<\/svg>)/g)].map(
      (m) => [m[1], m[2]],
    ),
  );
}
/** The buttons' drawings alone, by pitch class. */
const buttonDrawings = (svg: string) =>
  new Map([...guianoDrawings(svg)].filter(([id]) => /^\d+$/.test(id)).map(([id, d]) => [Number(id), d]));

test("guianoSvg draws every button and string once, in one self-contained SVG, no two buttons alike, in every face and every bundled notation", () => {
  for (const id of PACKS) {
    for (const face of FACES) {
      const svg = guianoSvg(GUIANO, notation(id), face, { key: C });
      assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="[^"]+">.*<\/svg>$/);
      const drawn = guianoDrawings(svg);
      assert.deepEqual([...drawn.keys()].sort(), [...range(0, 11).map(String), "string-48", "string-60", "string-72"].sort());
      assert.equal(new Set(buttonDrawings(svg).values()).size, 12, `${id}, ${face}`);
    }
  }
});

test("guianoSvg draws each button's slice with the staff's own lines", () => {
  for (const id of PACKS) {
    const n = notation(id);
    const pattern = n.staff.semitonePattern.map((s) => ((s % 12) + 12) % 12);
    const [below, above] = SLICE_WINDOW;
    const perSemitone = GUIANO.buttons[0].height / (above - below);
    for (const [pc, svg] of buttonDrawings(guianoSvg(GUIANO, n, "staff", { key: C }))) {
      // The slice's semitones, from its lowest (C or F sharp), the window's top at the button's top.
      const base = pc < 6 ? 0 : 6;
      const lines = [...svg.matchAll(/<line class="line" x1="[^"]+" y1="([-\d.]+)"/g)].map((m) =>
        Math.round(base + above - Number(m[1]) / perSemitone),
      );
      const expected: number[] = [];
      for (let s = base + below + 1; s < base + above; s++) if (pattern.includes(((s % 12) + 12) % 12)) expected.push(s);
      assert.deepEqual(
        lines.sort((a, b) => a - b),
        expected,
        `${id}, ${pc}`,
      );
    }
  }
});

test("guianoSvg's letters are on the pack's colours, filled for a solid head and outlined for a hollow one", () => {
  const n = notation("oval-4-369");
  for (const [pc, svg] of buttonDrawings(guianoSvg(GUIANO, n, "letters", { key: C }))) {
    const head = resolveHead(n, pc, "crotchet");
    const colour = svg.match(/<rect class="colour"[^>]*>/)![0];
    if (head.hollow) assert.match(colour, new RegExp(`fill="#ffffff" stroke="${head.color}"`), `${pc}`);
    else assert.match(colour, new RegExp(`fill="${head.color}"/>`), `${pc}`);
  }
});

test("guianoSvg's letters take Kite's sequence for a pack whose heads have one colour", () => {
  const kite = notation("kite-4-369");
  assert.deepEqual(
    KITE_SEQUENCE.map(({ color, hollow }) => ({ color, hollow })),
    Array.from({ length: 12 }, (_, pc) => {
      const { color, hollow } = resolveHead(kite, pc, "crotchet");
      return { color, hollow };
    }),
    "Kite's sequence is Kite's own heads",
  );
  for (const [pc, svg] of buttonDrawings(guianoSvg(GUIANO, notation("oval-3-3579"), "letters", { key: C }))) {
    const { color, hollow } = KITE_SEQUENCE[pc];
    const colour = svg.match(/<rect class="colour"[^>]*>/)![0];
    assert.match(colour, hollow ? new RegExp(`stroke="${color}"`) : new RegExp(`fill="${color}"/>`), `${pc}`);
  }
});

test("guianoSvg's large heads carry no letter where the pack's twelve heads all differ, and one where they do not", () => {
  const letters = (id: string) =>
    [...buttonDrawings(guianoSvg(GUIANO, notation(id), "heads", { key: C })).values()].filter((svg) =>
      svg.includes('class="letter"'),
    ).length;
  assert.equal(letters("kite-4-369"), 0);
  assert.equal(letters("oval-4-369"), 12);
});

test("touchLetters spells once from the key: flats in F, sharps in G and C", () => {
  assert.equal(touchLetters(majorKey("F"))[10], "Bb");
  assert.equal(touchLetters(majorKey("G"))[10], "A#");
  assert.equal(touchLetters(majorKey("C"))[6], "F#");
  assert.equal(touchLetters(majorKey("Eb"))[1], "Db");
  assert.equal(touchLetters({ tonic: { step: "d", alter: 0 }, mode: "minor" })[10], "Bb");
  const drawn = buttonDrawings(guianoSvg(GUIANO, notation("kite-4-369"), "letters", { key: majorKey("F") }));
  assert.match(drawn.get(10)!, />Bb<\/text>/);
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

test("guianoSvg draws a pressed and a hinted button apart from a plain one and each other, and a pressed string apart, changing nothing else", () => {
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
      const hinted = guianoDrawings(guianoSvg(GUIANO, notation(id), face, { key: C, hint: 64 }));
      assert.notEqual(hinted.get("4"), plain.get("4"), `${id}, ${face}`);
      assert.notEqual(hinted.get("4"), pressed.get("4"), `${id}, ${face}`);
    }
  }
});
