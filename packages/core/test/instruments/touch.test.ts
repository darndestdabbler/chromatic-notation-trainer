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
  type GuianoLayoutName,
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
const LAYOUTS: GuianoLayoutName[] = ["loop", "rows"];
type Laid = ReturnType<typeof guianoLayout>;
type Cell = Laid["buttons"][number] | Laid["strings"][number];
const cells = (g: Laid): Cell[] => [...g.buttons, ...g.strings];
const within = (c: Cell, p: { x: number; y: number }) =>
  p.x >= c.x && p.x <= c.x + c.width && p.y >= c.y && p.y <= c.y + c.height;
/** How far two spans overlap: negative where they are apart. */
const overlap = (a0: number, a1: number, b0: number, b1: number) => Math.min(a1, b1) - Math.max(a0, b0);

test("guianoLayout gives every button and string of rows 48 points each way and of loop 44 wide and 48 high, inside the box", () => {
  for (const layout of LAYOUTS) {
    const guiano = guianoLayout(PHONE, layout);
    assert.equal(guiano.buttons.length, 12);
    assert.deepEqual(guiano.buttons.map((b) => b.pitchClass).sort((a, b) => a - b), range(0, 11));
    const wide = layout === "rows" ? 48 : 44;
    for (const c of cells(guiano)) {
      assert.ok(c.width >= wide && c.height >= 48, `${layout}: ${c.width} by ${c.height}`);
      assert.ok(c.x >= -1e-9 && c.y >= -1e-9 && c.x + c.width <= PHONE.width + 1e-9 && c.y + c.height <= PHONE.height + 1e-9);
    }
    for (const [i, a] of cells(guiano).entries()) {
      for (const b of cells(guiano).slice(i + 1)) {
        const apart = overlap(a.x, a.x + a.width, b.x, b.x + b.width) <= 1e-9 || overlap(a.y, a.y + a.height, b.y, b.y + b.height) <= 1e-9;
        assert.ok(apart, `${layout}: two cells overlap`);
      }
    }
  }
});

test("guianoLayout runs the buttons in a loop, each beside the next or facing it across the gap, B and C included", () => {
  for (const layout of LAYOUTS) {
    const guiano = guianoLayout(PHONE, layout);
    const button = (pc: number) => guiano.buttons.find((b) => b.pitchClass === pc)!;
    const gap = guiano.buttons[0].width / 4;
    for (let pc = 0; pc < 12; pc++) {
      const [a, b] = [button(pc), button((pc + 1) % 12)];
      const across = overlap(a.y, a.y + a.height, b.y, b.y + b.height);
      const along = overlap(a.x, a.x + a.width, b.x, b.x + b.width);
      const side = close(a.x + a.width, b.x) || close(b.x + b.width, a.x);
      const faces = close(a.x + a.width + gap, b.x) || close(b.x + b.width + gap, a.x);
      const end = close(a.y + a.height, b.y) || close(b.y + b.height, a.y);
      assert.ok((across > 1e-9 && (side || faces)) || (along > 1e-9 && end), `${layout}: ${pc} and ${(pc + 1) % 12}`);
    }
  }
});

test("guianoLayout puts six buttons left of the middle and six right, F# to B left in loop and C to D with A to B left in rows", () => {
  const left = (layout: GuianoLayoutName) =>
    guianoLayout(PHONE, layout)
      .buttons.filter((b) => b.x + b.width / 2 < PHONE.width / 2)
      .map((b) => b.pitchClass)
      .sort((a, b) => a - b);
  assert.deepEqual(left("loop"), [6, 7, 8, 9, 10, 11]);
  assert.deepEqual(left("rows"), [0, 1, 2, 9, 10, 11]);
});

test("guianoLayout gives each string twice in loop, on its outer edges, lowest at the bottom, and once in rows, lowest at the left", () => {
  for (const strings of [[...GUIANO_STRINGS], [48, 60, 72]]) {
    const loop = guianoLayout(PHONE, "loop", strings);
    const edge = (x: number) =>
      loop.strings
        .filter((s) => close(s.x, x))
        .sort((a, b) => b.y - a.y)
        .map((s) => s.lowest);
    assert.equal(loop.strings.length, 2 * strings.length);
    assert.deepEqual(edge(0), strings);
    assert.deepEqual(edge(PHONE.width - loop.strings[0].width), strings);
    const buttons = { left: Math.min(...loop.buttons.map((b) => b.x)), right: Math.max(...loop.buttons.map((b) => b.x + b.width)) };
    assert.ok(loop.strings.every((s) => s.x + s.width <= buttons.left + 1e-9 || s.x >= buttons.right - 1e-9));
    const rows = guianoLayout(PHONE, "rows", strings);
    const lowest = Math.max(...rows.buttons.map((b) => b.y + b.height));
    assert.deepEqual(
      [...rows.strings].sort((a, b) => a.x - b.x).map((s) => s.lowest),
      strings,
    );
    assert.ok(rows.strings.every((s) => s.y >= lowest - 1e-9));
  }
  assert.deepEqual([...GUIANO_STRINGS], [48, 60, 72, 84]);
});

test("guianoLayout puts the octave mark at the meeting of B and C", () => {
  for (const layout of LAYOUTS) {
    const guiano = guianoLayout(PHONE, layout);
    const [b, c] = [11, 0].map((pc) => guiano.buttons.find((x) => x.pitchClass === pc)!);
    const near = (cell: Cell) => Math.hypot(
      Math.max(cell.x - guiano.mark.x, 0, guiano.mark.x - cell.x - cell.width),
      Math.max(cell.y - guiano.mark.y, 0, guiano.mark.y - cell.y - cell.height),
    );
    assert.ok(near(b) <= b.width / 4 && near(c) <= c.width / 4, layout);
  }
});

test("guianoAt gives every point of a button its pitch class and of a string its C", () => {
  for (const layout of LAYOUTS) {
    const guiano = guianoLayout(PHONE, layout);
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
        assert.deepEqual(guianoAt(guiano, point), expected, `${layout}: ${JSON.stringify(expected)} at ${point.x},${point.y}`);
      }
    }
  }
});

test("guianoAt gives a point just outside a button that button, and nothing beyond a quarter of a button or in the hollow", () => {
  for (const layout of LAYOUTS) {
    const guiano = guianoLayout(PHONE, layout);
    const w = guiano.buttons[0].width;
    let outside = 0;
    for (const b of guiano.buttons) {
      const [cx, cy] = [b.x + b.width / 2, b.y + b.height / 2];
      for (const point of [
        { x: b.x - 0.1 * w, y: cy },
        { x: b.x + b.width + 0.1 * w, y: cy },
        { x: cx, y: b.y - 0.1 * w },
        { x: cx, y: b.y + b.height + 0.1 * w },
      ]) {
        if (cells(guiano).some((c) => within(c, point))) continue;
        assert.deepEqual(guianoAt(guiano, point), { pitchClass: b.pitchClass }, `${layout}: ${point.x},${point.y}`);
        outside++;
      }
    }
    assert.ok(outside >= 6, `${layout}: ${outside} points outside a button`);
    for (const point of [
      { x: -0.3 * w, y: 1 },
      { x: PHONE.width + 0.3 * w, y: PHONE.height / 2 },
      { x: PHONE.width / 2, y: PHONE.height + 0.3 * w },
    ]) {
      assert.equal(guianoAt(guiano, point), undefined, `${layout}: ${point.x},${point.y}`);
    }
  }
  assert.equal(guianoAt(guianoLayout(PHONE, "loop"), { x: PHONE.width / 2, y: PHONE.height / 2 }), undefined, "the hollow");
});

// ---- The guiano drawn -------------------------------------------------------

const PACKS = ["kite-4-369", "oval-4-369", "oval-3-3579", "oval-3-48"];
const notation = (id: string): Notation =>
  loadNotation(
    JSON.parse(readFileSync(join(import.meta.dirname, "..", "..", "fixtures", "packs", id, `${id}-config.json`), "utf8")),
  );
const FACES: TouchFace[] = ["staff", "letters", "heads"];
const C = majorKey("C");
const GUIANO = guianoLayout(PHONE, "loop");

/**
 * Each of the guiano's drawings in order, with its id (a pitch class, string-<its C>, or mark), its id and place taken
 * out: the loop's strings come twice.
 */
function guianoDrawings(svg: string): [string, string][] {
  return [...svg.matchAll(/<g id="guiano-([\w-]+)" transform="translate\([^)]*\)">(.*?)<\/g>(?=<g id="guiano-|<\/svg>)/g)].map(
    (m) => [m[1], m[2]],
  );
}
/** The buttons' drawings alone, by pitch class. */
const buttonDrawings = (svg: string) =>
  new Map([...guianoDrawings(svg)].filter(([id]) => /^\d+$/.test(id)).map(([id, d]) => [Number(id), d]));

test("guianoSvg draws every button once, every cell of a string and the mark once, in one self-contained SVG, no two buttons alike, in both layouts, every face and every bundled notation", () => {
  for (const layout of LAYOUTS) {
    const guiano = guianoLayout(PHONE, layout);
    const strings = GUIANO_STRINGS.flatMap((c) => (layout === "loop" ? [c, c] : [c])).map((c) => `string-${c}`);
    for (const id of PACKS) {
      for (const face of FACES) {
        const svg = guianoSvg(guiano, notation(id), face, { key: C });
        assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="[^"]+">.*<\/svg>$/);
        const ids = guianoDrawings(svg).map(([key]) => key);
        assert.deepEqual(ids.sort(), [...range(0, 11).map(String), ...strings, "mark"].sort(), `${layout}, ${id}, ${face}`);
        assert.equal(svg.match(/class="mark"/g)?.length, 1, `${layout}, ${id}, ${face}`);
        assert.equal(new Set(buttonDrawings(svg).values()).size, 12, `${layout}, ${id}, ${face}`);
      }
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

test("guianoSvg draws each cell of a string round and names it by its octave's number, 3 to 6", () => {
  for (const layout of LAYOUTS) {
    const guiano = guianoLayout(PHONE, layout);
    const drawn = guianoDrawings(guianoSvg(guiano, notation("kite-4-369"), "staff", { key: C }));
    for (const s of guiano.strings) {
      const [, drawing] = drawn.find(([key]) => key === `string-${s.lowest}`)!;
      assert.match(drawing, new RegExp(`<text[^>]*>${Math.floor(s.lowest / 12) - 1}</text>`), `${layout}, ${s.lowest}`);
      const rx = Number(drawing.match(/<rect [^>]*rx="([\d.]+)"/)![1]);
      assert.ok(Math.abs(rx - Math.min(s.width, s.height) / 2) < 1e-3, `${layout}, ${s.lowest}: rx ${rx}`);
    }
    assert.deepEqual(
      [...new Set(drawn.filter(([key]) => key.startsWith("string-")).map(([, d]) => d.match(/>(\d)<\/text>/)![1]))].sort(),
      ["3", "4", "5", "6"],
    );
  }
});

test("guianoSvg's hint rings one button and every cell of its octave's string, and its button only outside the strings", () => {
  for (const layout of LAYOUTS) {
    const guiano = guianoLayout(PHONE, layout);
    const twice = layout === "loop" ? 2 : 1;
    for (const id of PACKS) {
      const ringed = (hint: number) =>
        guianoDrawings(guianoSvg(guiano, notation(id), "staff", { key: C, hint }))
          .filter(([, d]) => d.includes('class="hint"'))
          .map(([key]) => key)
          .sort();
      assert.deepEqual(ringed(67), ["7", ...Array(twice).fill("string-60")], `${layout}, ${id}`);
      assert.deepEqual(ringed(84), ["0", ...Array(twice).fill("string-84")], `${layout}, ${id}`);
      assert.deepEqual(ringed(96), ["0"], `${layout}, ${id}`);
      assert.deepEqual(ringed(47), ["11"], `${layout}, ${id}`);
    }
  }
});

test("guianoSvg draws a pressed, a hinted and a dimmed button and a pressed and a set string apart, changing nothing else", () => {
  for (const layout of LAYOUTS) {
    const guiano = guianoLayout(PHONE, layout);
    for (const id of PACKS) {
      const n = notation(id);
      for (const face of FACES) {
        const plain = guianoDrawings(guianoSvg(guiano, n, face, { key: C }));
        /** The drawings that differ from the plain guiano's, by id, and whether every other is the same. */
        const changed = (options: Omit<Parameters<typeof guianoSvg>[3], "key">) => {
          const drawn = guianoDrawings(guianoSvg(guiano, n, face, { key: C, ...options }));
          assert.deepEqual(drawn.map(([key]) => key), plain.map(([key]) => key));
          return drawn.filter(([, d], i) => d !== plain[i][1]).map(([key]) => key);
        };
        const where = `${layout}, ${id}, ${face}`;
        const strings = layout === "loop" ? 2 : 1;
        assert.deepEqual(changed({ pressed: { pitchClasses: [4], strings: [60] } }), ["4", ...Array(strings).fill("string-60")], where);
        assert.deepEqual(changed({ set: 72 }), Array(strings).fill("string-72"), where);
        assert.deepEqual(changed({ dimmed: [4, 9] }), ["4", "9"], where);
        const pressed = guianoDrawings(guianoSvg(guiano, n, face, { key: C, pressed: { pitchClasses: [4] } }));
        const hinted = guianoDrawings(guianoSvg(guiano, n, face, { key: C, hint: 64 }));
        const four = (drawn: [string, string][]) => drawn.find(([key]) => key === "4")![1];
        assert.notEqual(four(hinted), four(plain), where);
        assert.notEqual(four(hinted), four(pressed), where);
        // A set string unlike a pressed one, and a dimmed button still drawn with its head or its letter.
        const setDrawn = guianoDrawings(guianoSvg(guiano, n, face, { key: C, set: 60 }));
        const pressedString = guianoDrawings(guianoSvg(guiano, n, face, { key: C, pressed: { strings: [60] } }));
        const sixty = (drawn: [string, string][]) => drawn.find(([key]) => key === "string-60")![1];
        assert.notEqual(sixty(setDrawn), sixty(pressedString), where);
        const dimmed = four(guianoDrawings(guianoSvg(guiano, n, face, { key: C, dimmed: [4] })));
        const head = n.shapes[resolveHead(n, 4, "crotchet").shape].svgPath;
        if (face === "letters") assert.match(dimmed, />E<\/text>/, where);
        else assert.ok(dimmed.includes(head), where);
      }
    }
  }
});
