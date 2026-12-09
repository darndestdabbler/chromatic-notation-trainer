import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  PITCH_OCT_STRINGS,
  pitchOctAt,
  pitchOctLayout,
  pitchOctMarks,
  pitchOctSvg,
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

// ---- The PitchOct laid out --------------------------------------------------

/** A 360-wide phone's box for the PitchOct, less its padding, at the app's height for it (session 95). */
const PHONE = { width: 328, height: 204 };
type Laid = ReturnType<typeof pitchOctLayout>;
type Cell = Laid["buttons"][number] | Laid["strings"][number];
const cells = (g: Laid): Cell[] => [...g.buttons, ...g.strings];
const within = (c: Cell, p: { x: number; y: number }) =>
  p.x >= c.x && p.x <= c.x + c.width && p.y >= c.y && p.y <= c.y + c.height;
/** How far two spans overlap: negative where they are apart. */
const overlap = (a0: number, a1: number, b0: number, b1: number) => Math.min(a1, b1) - Math.max(a0, b0);

test("pitchOctLayout gives every button 48 wide and every string 44, each 60 high, inside the box", () => {
  const pitchOct = pitchOctLayout(PHONE);
  assert.equal(pitchOct.buttons.length, 12);
  assert.deepEqual(pitchOct.buttons.map((b) => b.pitchClass).sort((a, b) => a - b), range(0, 11));
  for (const c of cells(pitchOct)) {
    const wide = "pitchClass" in c ? 48 : 44;
    assert.ok(c.width >= wide && c.height >= 60 - 1e-9, `${c.width} by ${c.height}`);
    assert.ok(c.x >= -1e-9 && c.y >= -1e-9 && c.x + c.width <= PHONE.width + 1e-9 && c.y + c.height <= PHONE.height + 1e-9);
  }
  for (const [i, a] of cells(pitchOct).entries()) {
    for (const b of cells(pitchOct).slice(i + 1)) {
      const apart = overlap(a.x, a.x + a.width, b.x, b.x + b.width) <= 1e-9 || overlap(a.y, a.y + a.height, b.y, b.y + b.height) <= 1e-9;
      assert.ok(apart, "two cells overlap");
    }
  }
});

test("pitchOctLayout puts a space a fifth of a row high, at least 12 points, between the rows and over the strings", () => {
  for (const pitchOct of [pitchOctLayout(PHONE), pitchOctLayout(PHONE, undefined, { strumLine: true })]) {
    const tops = [...new Set(cells(pitchOct).map((c) => c.y))].sort((a, b) => a - b);
    assert.equal(tops.length, 3);
    const h = pitchOct.buttons[0].height;
    for (const [i, top] of tops.slice(1).entries()) {
      const space = top - (tops[i] + h);
      assert.ok(close(space, h / 5) && space >= 12 - 1e-9, `${space}`);
    }
    assert.ok(close(tops[2] + pitchOct.strings[0].height, PHONE.height), "the rows and spaces fill the box");
  }
});

test("pitchOctLayout runs the buttons in a loop, each beside the next or facing it across the gap or the rows' space, B and C included", () => {
  const pitchOct = pitchOctLayout(PHONE);
  const button = (pc: number) => pitchOct.buttons.find((b) => b.pitchClass === pc)!;
  const gap = pitchOct.buttons[0].width / 4;
  const space = pitchOct.buttons[0].height / 5;
  for (let pc = 0; pc < 12; pc++) {
    const [a, b] = [button(pc), button((pc + 1) % 12)];
    const across = overlap(a.y, a.y + a.height, b.y, b.y + b.height);
    const along = overlap(a.x, a.x + a.width, b.x, b.x + b.width);
    const side = close(a.x + a.width, b.x) || close(b.x + b.width, a.x);
    const faces = close(a.x + a.width + gap, b.x) || close(b.x + b.width + gap, a.x);
    const end = close(a.y + a.height + space, b.y) || close(b.y + b.height + space, a.y);
    assert.ok((across > 1e-9 && (side || faces)) || (along > 1e-9 && end), `${pc} and ${(pc + 1) % 12}`);
  }
});

test("pitchOctLayout puts the six buttons left of the gap on the left side and the six right of it on the right", () => {
  const pitchOct = pitchOctLayout(PHONE);
  const on = (side: string) =>
    pitchOct.buttons
      .filter((b) => b.side === side)
      .map((b) => b.pitchClass)
      .sort((a, b) => a - b);
  assert.deepEqual(on("left"), [0, 1, 2, 9, 10, 11]);
  assert.deepEqual(on("right"), [3, 4, 5, 6, 7, 8]);
  for (const b of pitchOct.buttons) assert.equal(b.side, b.x + b.width / 2 < PHONE.width / 2 ? "left" : "right", `${b.pitchClass}`);
});

test("pitchOctLayout runs the strings mirrored under the buttons: the lowest at both edges, the highest once in the middle, on neither side", () => {
  for (const [strings, octaves] of [
    [[...PITCH_OCT_STRINGS], [3, 4, 5, 6, 5, 4, 3]],
    [[48, 60, 72], [3, 4, 5, 4, 3]],
  ] as const) {
    const pitchOct = pitchOctLayout(PHONE, strings);
    const lowest = Math.max(...pitchOct.buttons.map((b) => b.y + b.height));
    const row = [...pitchOct.strings].sort((a, b) => a.x - b.x);
    assert.deepEqual(row.map((s) => Math.floor(s.lowest / 12) - 1), octaves);
    assert.ok(row.every((s) => s.y >= lowest - 1e-9));
    const middle = (row.length - 1) / 2;
    for (const [i, s] of row.entries()) {
      assert.equal(s.side, i < middle ? "left" : i > middle ? "right" : undefined, `${i}`);
    }
    assert.ok(close(row[middle].x + row[middle].width / 2, PHONE.width / 2), "the highest in the middle");
  }
  assert.deepEqual([...PITCH_OCT_STRINGS], [48, 60, 72, 84]);
});

test("pitchOctLayout puts the octave mark at the meeting of B and C", () => {
  const pitchOct = pitchOctLayout(PHONE);
  const [b, c] = [11, 0].map((pc) => pitchOct.buttons.find((x) => x.pitchClass === pc)!);
  const near = (cell: Cell) => Math.hypot(
    Math.max(cell.x - pitchOct.mark.x, 0, pitchOct.mark.x - cell.x - cell.width),
    Math.max(cell.y - pitchOct.mark.y, 0, pitchOct.mark.y - cell.y - cell.height),
  );
  assert.ok(near(b) <= b.width / 4 && near(c) <= c.width / 4);
  // In the middle of the space between C and B under it.
  assert.ok(close(pitchOct.mark.x, c.x + c.width / 2));
  assert.ok(close(pitchOct.mark.y, (c.y + c.height + b.y) / 2));
});

test("pitchOctAt gives every point of a button its pitch class and of a string its C, with the cell's side", () => {
  const pitchOct = pitchOctLayout(PHONE);
  const inset = 0.01;
  for (const c of cells(pitchOct)) {
    const side = c.side ? { side: c.side } : {};
    const expected = "pitchClass" in c ? { pitchClass: c.pitchClass, ...side } : { string: c.lowest, ...side };
    for (const point of [
      { x: c.x + c.width / 2, y: c.y + c.height / 2 },
      { x: c.x + inset, y: c.y + inset },
      { x: c.x + c.width - inset, y: c.y + inset },
      { x: c.x + inset, y: c.y + c.height - inset },
      { x: c.x + c.width - inset, y: c.y + c.height - inset },
    ]) {
      assert.deepEqual(pitchOctAt(pitchOct, point), expected, `${JSON.stringify(expected)} at ${point.x},${point.y}`);
    }
  }
  const bottom = PHONE.height - 1;
  assert.deepEqual(pitchOctAt(pitchOct, { x: 1, y: bottom }), { string: 48, side: "left" });
  assert.deepEqual(pitchOctAt(pitchOct, { x: PHONE.width - 1, y: bottom }), { string: 48, side: "right" });
  assert.deepEqual(pitchOctAt(pitchOct, { x: PHONE.width / 2, y: bottom }), { string: 84 });
});

test("pitchOctAt gives a point just outside a button that button, and nothing beyond a quarter of a button", () => {
  const pitchOct = pitchOctLayout(PHONE);
  const w = pitchOct.buttons[0].width;
  let outside = 0;
  for (const b of pitchOct.buttons) {
    const [cx, cy] = [b.x + b.width / 2, b.y + b.height / 2];
    for (const point of [
      { x: b.x - 0.1 * w, y: cy },
      { x: b.x + b.width + 0.1 * w, y: cy },
      { x: cx, y: b.y - 0.1 * w },
      { x: cx, y: b.y + b.height + 0.1 * w },
    ]) {
      if (cells(pitchOct).some((c) => within(c, point))) continue;
      assert.deepEqual(pitchOctAt(pitchOct, point), { pitchClass: b.pitchClass, side: b.side }, `${point.x},${point.y}`);
      outside++;
    }
  }
  assert.ok(outside >= 6, `${outside} points outside a button`);
  for (const point of [
    { x: -0.3 * w, y: 1 },
    { x: PHONE.width + 0.3 * w, y: PHONE.height / 2 },
    { x: PHONE.width / 2, y: PHONE.height + 0.3 * w },
  ]) {
    assert.equal(pitchOctAt(pitchOct, point), undefined, `${point.x},${point.y}`);
  }
});

test("pitchOctAt gives a point in a space between rows the nearer cell, above or below", () => {
  for (const pitchOct of [pitchOctLayout(PHONE), pitchOctLayout(PHONE, undefined, { strumLine: true })]) {
    const [top, lower] = [0, 1].map((r) => pitchOct.buttons.filter((b) => (r === 0 ? close(b.y, 0) : b.y > 0)));
    assert.equal(top.length, 6);
    assert.equal(lower.length, 6);
    const expected = (c: Cell) =>
      "pitchClass" in c ? { pitchClass: c.pitchClass, side: c.side } : { string: c.lowest, ...(c.side && { side: c.side }) };
    for (const a of top) {
      const b = lower.find((x) => close(x.x, a.x))!;
      const x = a.x + a.width / 2;
      const space = b.y - (a.y + a.height);
      assert.deepEqual(pitchOctAt(pitchOct, { x, y: a.y + a.height + 0.25 * space }), expected(a));
      assert.deepEqual(pitchOctAt(pitchOct, { x, y: b.y - 0.25 * space }), expected(b));
    }
    for (const b of lower) {
      const x = b.x + b.width / 2;
      const s = pitchOct.strings.find((c) => c.x <= x && x <= c.x + c.width)!;
      const space = s.y - (b.y + b.height);
      assert.ok(space > 0);
      assert.deepEqual(pitchOctAt(pitchOct, { x, y: b.y + b.height + 0.25 * space }), expected(b));
      assert.deepEqual(pitchOctAt(pitchOct, { x, y: s.y - 0.25 * space }), expected(s));
    }
  }
});

// ---- The PitchOct drawn -----------------------------------------------------

const PACKS = ["kite-4-369", "oval-4-369", "oval-3-3579", "oval-3-48"];
const notation = (id: string): Notation =>
  loadNotation(
    JSON.parse(readFileSync(join(import.meta.dirname, "..", "..", "fixtures", "packs", id, `${id}-config.json`), "utf8")),
  );
const FACES: TouchFace[] = ["staff", "letters", "heads"];
const C = majorKey("C");
const PITCH_OCT = pitchOctLayout(PHONE);

/**
 * Each of the PitchOct's drawings in order, with its id (a pitch class, string-<its C>, or mark), its id and place taken
 * out: every string but the highest comes twice.
 */
function pitchOctDrawings(svg: string): [string, string][] {
  return [...svg.matchAll(/<g id="pitch-oct-([\w-]+)" transform="translate\([^)]*\)">(.*?)<\/g>(?=<g id="pitch-oct-|<\/svg>)/g)].map(
    (m) => [m[1], m[2]],
  );
}
/** The buttons' drawings alone, by pitch class. */
const buttonDrawings = (svg: string) =>
  new Map([...pitchOctDrawings(svg)].filter(([id]) => /^\d+$/.test(id)).map(([id, d]) => [Number(id), d]));

test("pitchOctSvg draws every button once, every cell of a string and the mark once, in one self-contained SVG, no two buttons alike, in every face and every bundled notation", () => {
  const strings = [48, 60, 72, 84, 72, 60, 48].map((c) => `string-${c}`);
  for (const id of PACKS) {
    for (const face of FACES) {
      const svg = pitchOctSvg(PITCH_OCT, notation(id), face, { key: C });
      assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="[^"]+">.*<\/svg>$/);
      const ids = pitchOctDrawings(svg).map(([key]) => key);
      assert.deepEqual(ids.sort(), [...range(0, 11).map(String), ...strings, "mark"].sort(), `${id}, ${face}`);
      assert.equal(svg.match(/class="mark"/g)?.length, 1, `${id}, ${face}`);
      assert.equal(new Set(buttonDrawings(svg).values()).size, 12, `${id}, ${face}`);
    }
  }
});

test("pitchOctSvg draws each button's slice with the staff's own lines", () => {
  for (const id of PACKS) {
    const n = notation(id);
    const pattern = n.staff.semitonePattern.map((s) => ((s % 12) + 12) % 12);
    const [below, above] = SLICE_WINDOW;
    const perSemitone = PITCH_OCT.buttons[0].height / (above - below);
    for (const [pc, svg] of buttonDrawings(pitchOctSvg(PITCH_OCT, n, "staff", { key: C }))) {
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

test("pitchOctSvg's letters are on the pack's colours, filled for a solid head and outlined for a hollow one", () => {
  const n = notation("oval-4-369");
  for (const [pc, svg] of buttonDrawings(pitchOctSvg(PITCH_OCT, n, "letters", { key: C }))) {
    const head = resolveHead(n, pc, "crotchet");
    const colour = svg.match(/<rect class="colour"[^>]*>/)![0];
    if (head.hollow) assert.match(colour, new RegExp(`fill="#ffffff" stroke="${head.color}"`), `${pc}`);
    else assert.match(colour, new RegExp(`fill="${head.color}"/>`), `${pc}`);
  }
});

test("pitchOctSvg's letters take Kite's sequence for a pack whose heads have one colour", () => {
  const kite = notation("kite-4-369");
  assert.deepEqual(
    KITE_SEQUENCE.map(({ color, hollow }) => ({ color, hollow })),
    Array.from({ length: 12 }, (_, pc) => {
      const { color, hollow } = resolveHead(kite, pc, "crotchet");
      return { color, hollow };
    }),
    "Kite's sequence is Kite's own heads",
  );
  for (const [pc, svg] of buttonDrawings(pitchOctSvg(PITCH_OCT, notation("oval-3-3579"), "letters", { key: C }))) {
    const { color, hollow } = KITE_SEQUENCE[pc];
    const colour = svg.match(/<rect class="colour"[^>]*>/)![0];
    assert.match(colour, hollow ? new RegExp(`stroke="${color}"`) : new RegExp(`fill="${color}"/>`), `${pc}`);
  }
});

test("pitchOctSvg's large heads carry no letter where the pack's twelve heads all differ, and one where they do not", () => {
  const letters = (id: string) =>
    [...buttonDrawings(pitchOctSvg(PITCH_OCT, notation(id), "heads", { key: C })).values()].filter((svg) =>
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
  const drawn = buttonDrawings(pitchOctSvg(PITCH_OCT, notation("kite-4-369"), "letters", { key: majorKey("F") }));
  assert.match(drawn.get(10)!, />Bb<\/text>/);
});

test("pitchOctSvg draws each cell of a string round and names it by its octave's number, 3 to 6", () => {
  const drawn = pitchOctDrawings(pitchOctSvg(PITCH_OCT, notation("kite-4-369"), "staff", { key: C }));
  for (const s of PITCH_OCT.strings) {
    const [, drawing] = drawn.find(([key]) => key === `string-${s.lowest}`)!;
    assert.match(drawing, new RegExp(`<text[^>]*>${Math.floor(s.lowest / 12) - 1}</text>`), `${s.lowest}`);
    const rx = Number(drawing.match(/<rect [^>]*rx="([\d.]+)"/)![1]);
    assert.ok(Math.abs(rx - Math.min(s.width, s.height) / 2) < 1e-3, `${s.lowest}: rx ${rx}`);
  }
  assert.deepEqual(
    drawn.filter(([key]) => key.startsWith("string-")).map(([, d]) => d.match(/>(\d)<\/text>/)![1]),
    ["3", "4", "5", "6", "5", "4", "3"],
  );
});

test("pitchOctSvg's drawing stands: the same whatever is pressed, set, ringed or dimmed, which it does not take", () => {
  for (const id of PACKS) {
    for (const face of FACES) {
      const plain = pitchOctSvg(PITCH_OCT, notation(id), face, { key: C });
      const marked = { key: C, pressed: { pitchClasses: [4], strings: [60] }, set: 72, hint: 64, dimmed: [9] };
      // @ts-expect-error -- the drawing takes the key alone; the marks are pitchOctMarks'.
      assert.equal(pitchOctSvg(PITCH_OCT, notation(id), face, marked), plain, `${id}, ${face}`);
      assert.ok(!plain.includes('class="hint"'), `${id}, ${face}`);
    }
  }
});

/** The cells pitchOctMarks draws for some marks, by id, sorted. */
const markedCells = (options: Parameters<typeof pitchOctMarks>[1]) =>
  pitchOctDrawings(pitchOctMarks(PITCH_OCT, options))
    .map(([key]) => key)
    .sort();

test("pitchOctMarks draws nothing when given nothing, in pitchOctSvg's own frame", () => {
  const marks = pitchOctMarks(PITCH_OCT, {});
  assert.deepEqual(pitchOctDrawings(marks), []);
  const frame = (svg: string) => svg.match(/viewBox="([^"]+)"/)![1];
  assert.equal(frame(marks), frame(pitchOctSvg(PITCH_OCT, notation("kite-4-369"), "staff", { key: C })));
});

test("pitchOctMarks' hint rings one button and every cell of its octave's string, and its button only outside the strings", () => {
  const ringed = (hint: number) =>
    pitchOctDrawings(pitchOctMarks(PITCH_OCT, { hint }))
      .filter(([, d]) => d.includes('class="hint"'))
      .map(([key]) => key)
      .sort();
  assert.deepEqual(ringed(67), ["7", "string-60", "string-60"]);
  assert.deepEqual(ringed(84), ["0", "string-84"]);
  assert.deepEqual(ringed(96), ["0"]);
  assert.deepEqual(ringed(47), ["11"]);
});

test("pitchOctMarks holds a pressed, a hinted and a dimmed button and a pressed and a set string, each apart, and nothing else", () => {
  assert.deepEqual(markedCells({ pressed: { pitchClasses: [4], strings: [60] } }), ["4", "string-60", "string-60"]);
  assert.deepEqual(markedCells({ set: 72 }), ["string-72", "string-72"]);
  assert.deepEqual(markedCells({ set: 84 }), ["string-84"]);
  assert.deepEqual(markedCells({ dimmed: [4, 9] }), ["4", "9"]);
  const cell = (options: Parameters<typeof pitchOctMarks>[1], id: string) =>
    pitchOctDrawings(pitchOctMarks(PITCH_OCT, options)).find(([key]) => key === id)![1];
  // A pressed button has the heavier outline and a hinted one the ring; a dimmed one its face over its drawing.
  const pressed = cell({ pressed: { pitchClasses: [4] } }, "4");
  const hinted = cell({ hint: 64 }, "4");
  const dimmed = cell({ dimmed: [4] }, "4");
  assert.notEqual(pressed, hinted);
  assert.ok(!pressed.includes('class="hint"') && hinted.includes('class="hint"'));
  assert.match(dimmed, /fill="#ececec" fill-opacity="0\.7"/);
  assert.notEqual(dimmed, pressed);
  // A set string, dark with its number in white, unlike a pressed one; both keep the octave's number.
  const set = cell({ set: 60 }, "string-60");
  const pressedString = cell({ pressed: { strings: [60] } }, "string-60");
  assert.notEqual(set, pressedString);
  assert.match(set, /fill="#ffffff"[^>]*>4<\/text>/);
  assert.match(pressedString, />4<\/text>/);
});

// ---- Assistance: a string ringed alone, a string refused, the strum line (session 91) ----

test("pitchOctMarks rings a string alone, every cell of it, and no button", () => {
  const ringed = (options: Parameters<typeof pitchOctMarks>[1]) =>
    pitchOctDrawings(pitchOctMarks(PITCH_OCT, options))
      .filter(([, d]) => d.includes('class="hint"'))
      .map(([key]) => key)
      .sort();
  assert.deepEqual(ringed({ ringedString: 72 }), ["string-72", "string-72"]);
  assert.deepEqual(ringed({ ringedString: 84 }), ["string-84"]);
  // Beside the set string, the ring is drawn on the set cell.
  assert.deepEqual(ringed({ ringedString: 60, set: 60 }), ["string-60", "string-60"]);
});

test("pitchOctMarks outlines a refused string in red, every cell of it, and nothing else", () => {
  assert.deepEqual(markedCells({ refused: 48 }), ["string-48", "string-48"]);
  const drawn = pitchOctDrawings(pitchOctMarks(PITCH_OCT, { refused: 48 }));
  for (const [, d] of drawn) assert.match(d, /class="refused"[^>]*stroke="#d32f2f"/);
  assert.ok(!pitchOctMarks(PITCH_OCT, { set: 48 }).includes('class="refused"'));
});

const LINE = pitchOctLayout(PHONE, undefined, { strumLine: true });

test("pitchOctLayout's strum line is one cell across the whole bottom row, on neither side, the buttons as before", () => {
  assert.deepEqual(LINE.buttons, PITCH_OCT.buttons);
  assert.equal(LINE.strings.length, 1);
  const [line] = LINE.strings;
  assert.equal(line.side, undefined);
  assert.equal(line.lowest, 48);
  assert.ok(close(line.x, 0) && close(line.width, PHONE.width));
  assert.ok(close(line.y, PITCH_OCT.strings[0].y) && close(line.height, PITCH_OCT.strings[0].height));
  // Each string's octave kept where its string stands, mirrored as the strings are.
  assert.deepEqual(LINE.behind!.map((b) => b.lowest), [48, 60, 72, 84, 72, 60, 48]);
  LINE.behind!.forEach((b, i) => assert.ok(close(b.x, PITCH_OCT.strings[i].x + PITCH_OCT.strings[i].width / 2)));
  assert.equal(PITCH_OCT.behind, undefined);
});

test("pitchOctAt gives a touch anywhere on the strum line, either end too, as the line, with no side", () => {
  const bottom = PHONE.height - 1;
  for (const x of [1, PHONE.width / 4, PHONE.width / 2, PHONE.width - 1]) {
    assert.deepEqual(pitchOctAt(LINE, { x, y: bottom }), { string: 48 }, `${x}`);
  }
  assert.deepEqual(pitchOctAt(LINE, { x: 1, y: 1 }), { pitchClass: 0, side: "left" });
});

test("pitchOctSvg draws the strum line once, round, each octave's number grey behind it where its string stands", () => {
  const drawn = pitchOctDrawings(pitchOctSvg(LINE, notation("kite-4-369"), "staff", { key: C }));
  const lines = drawn.filter(([key]) => key.startsWith("string-"));
  assert.deepEqual(lines.map(([key]) => key), ["string-48"]);
  const [, drawing] = lines[0];
  const numbers = [...drawing.matchAll(/<text[^>]* x="([-\d.]+)"[^>]*fill="([^"]+)">(\d)<\/text>/g)];
  assert.deepEqual(numbers.map((m) => m[3]), ["3", "4", "5", "6", "5", "4", "3"]);
  for (const [i, m] of numbers.entries()) {
    assert.equal(m[2], "#b0b0b0");
    assert.ok(Math.abs(Number(m[1]) - LINE.behind![i].x) < 1e-3);
  }
  const rx = Number(drawing.match(/<rect [^>]*rx="([\d.]+)"/)![1]);
  assert.ok(Math.abs(rx - LINE.strings[0].height / 2) < 1e-3);
  // Pressed, the line keeps its grey numbers.
  const pressed = pitchOctDrawings(pitchOctMarks(LINE, { pressed: { strings: [48] } }));
  assert.deepEqual(pressed.map(([key]) => key), ["string-48"]);
  assert.equal(pressed[0][1].match(/fill="#b0b0b0"/g)?.length, 7);
});
