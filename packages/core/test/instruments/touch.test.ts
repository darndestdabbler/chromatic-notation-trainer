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
  pitchOctWritten,
  touchLetters,
  type TouchFace,
} from "../../src/instruments/touch.ts";
import { loadNotation, type Notation } from "../../src/pack/notation.ts";
import { quarterNoteScene, resolveHead } from "../../src/notation/scene.ts";
import { majorKey } from "../../src/curriculum/key.ts";

const close = (a: number, b: number) => Math.abs(a - b) < 1e-9;
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

// ---- The PitchOct laid out --------------------------------------------------

/** A 360-wide phone's column, the PitchOct across it (session 98). */
const WIDTH = 360;
type Laid = ReturnType<typeof pitchOctLayout>;
type Button = Laid["buttons"][number];
type Point = { x: number; y: number };
/** A button's hexagon, its corners in their places. */
const corners = (g: Laid, b: Point) => g.hexagon.map((c) => ({ x: b.x + c.x, y: b.y + c.y }));
/** Whether a point is inside a convex polygon, its edges included. */
const inside = (poly: Point[], p: Point) => {
  const crosses = poly.map((a, i) => {
    const b = poly[(i + 1) % poly.length];
    return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
  });
  return crosses.every((c) => c >= -1e-9) || crosses.every((c) => c <= 1e-9);
};
const button = (g: Laid, pc: number) => g.buttons.find((b) => b.pitchClass === pc)!;
/** pitchOctAt's answer for a button. */
const at = (b: Button) => ({ pitchClass: b.pitchClass, side: b.side });
/** The rows, bottom first, left to right, by pitch class. */
const BOTTOM = [8, 9, 10, 11, 0, 1];
const TOP = [2, 3, 4, 5, 6, 7];
/** A hexagon's height, point to point. */
const hexHeight = (g: Laid) => (2 * g.hexWidth) / Math.sqrt(3);

test("pitchOctLayout lays twelve regular hexagons, pointed at top and bottom, at least 48 wide, inside the box and apart", () => {
  for (const width of [WIDTH, 328]) {
    const g = pitchOctLayout(width);
    assert.equal(g.width, width);
    assert.deepEqual(g.buttons.map((b) => b.pitchClass).sort((a, b) => a - b), range(0, 11));
    assert.ok(g.hexWidth >= 48, `${g.hexWidth} at ${width}`);
    const sides = g.hexagon.map((a, i) => Math.hypot(g.hexagon[(i + 1) % 6].x - a.x, g.hexagon[(i + 1) % 6].y - a.y));
    for (const s of sides) assert.ok(close(s, g.hexWidth / Math.sqrt(3)), "a regular hexagon");
    // Its points at top and bottom, tilted a little: the highest and lowest corners nearly over the centre.
    const [top, bottom] = [g.hexagon.reduce((a, b) => (b.y < a.y ? b : a)), g.hexagon.reduce((a, b) => (b.y > a.y ? b : a))];
    assert.ok(Math.abs(top.x) < 0.15 * g.hexWidth && close(top.x, -bottom.x), "pointed at top and bottom");
    for (const b of g.buttons) {
      for (const c of corners(g, b)) assert.ok(c.x >= -1e-9 && c.x <= width + 1e-9 && c.y >= -1e-9 && c.y <= g.height);
    }
    for (const [i, a] of g.buttons.entries()) {
      for (const b of g.buttons.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= g.hexWidth - 1e-9, "two overlap");
    }
  }
});

test("pitchOctLayout climbs one semitone's height each step right along a row, the top row six semitones over the bottom", () => {
  const g = pitchOctLayout(WIDTH);
  const semitone = button(g, BOTTOM[0]).y - button(g, BOTTOM[1]).y;
  assert.ok(semitone > 0.1 * g.hexWidth, `${semitone}`);
  for (const row of [BOTTOM, TOP]) {
    for (let i = 1; i < 6; i++) {
      const [a, b] = [button(g, row[i - 1]), button(g, row[i])];
      assert.ok(close(a.y - b.y, semitone), `${row[i - 1]} to ${row[i]}`);
      assert.ok(b.x > a.x);
    }
  }
  for (let i = 0; i < 6; i++) assert.ok(close(button(g, BOTTOM[i]).y - button(g, TOP[i]).y, 6 * semitone), `${TOP[i]}`);
  // Each hexagon beside the next a semitone up, B beside C, and the top ones half a hexagon to the left.
  for (let i = 1; i < 6; i++) {
    for (const row of [BOTTOM, TOP]) {
      const [a, b] = [button(g, row[i - 1]), button(g, row[i])];
      assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 1.1 * g.hexWidth, `${row[i - 1]} beside ${row[i]}`);
    }
  }
  assert.ok(button(g, TOP[0]).x < button(g, BOTTOM[0]).x);
});

test("pitchOctLayout puts G# A A# D D# E on the left and the rest on the right, the seam between them wider", () => {
  const g = pitchOctLayout(WIDTH);
  const on = (side: string) =>
    g.buttons
      .filter((b) => b.side === side)
      .map((b) => b.pitchClass)
      .sort((a, b) => a - b);
  assert.deepEqual(on("left"), [2, 3, 4, 8, 9, 10]);
  assert.deepEqual(on("right"), [0, 1, 5, 6, 7, 11]);
  const apart = (a: number, b: number) => Math.hypot(button(g, a).x - button(g, b).x, button(g, a).y - button(g, b).y);
  // A# to B across the seam, about 4 points wider than A to A#.
  const wider = apart(10, 11) - apart(9, 10);
  assert.ok(wider > 3 && wider < 5, `${wider}`);
  assert.ok(close(apart(9, 10), g.hexWidth) && close(apart(11, 0), g.hexWidth));
});

test("pitchOctLayout runs the strings mirrored under the hexagons, a space a fifth of a hexagon's height below: the lowest at both edges, the highest once in the middle, on neither side", () => {
  for (const [strings, octaves] of [
    [[...PITCH_OCT_STRINGS], [3, 4, 5, 6, 5, 4, 3]],
    [[48, 60, 72], [3, 4, 5, 4, 3]],
  ] as const) {
    const g = pitchOctLayout(WIDTH, strings);
    const lowest = Math.max(...g.buttons.flatMap((b) => corners(g, b).map((c) => c.y)));
    const row = [...g.strings].sort((a, b) => a.x - b.x);
    assert.deepEqual(row.map((s) => Math.floor(s.lowest / 12) - 1), octaves);
    for (const s of row) {
      assert.ok(close(s.y - lowest, hexHeight(g) / 5) && close(s.height, hexHeight(g)) && close(s.y + s.height, g.height));
    }
    const middle = (row.length - 1) / 2;
    for (const [i, s] of row.entries()) {
      assert.equal(s.side, i < middle ? "left" : i > middle ? "right" : undefined, `${i}`);
    }
    assert.ok(close(row[0].x, 0) && close(row.at(-1)!.x + row.at(-1)!.width, WIDTH));
    assert.ok(close(row[middle].x + row[middle].width / 2, WIDTH / 2), "the highest in the middle");
  }
  assert.deepEqual([...PITCH_OCT_STRINGS], [48, 60, 72, 84]);
});

test("pitchOctLayout puts the octave mark under the seam where B meets C, outside every hexagon", () => {
  const g = pitchOctLayout(WIDTH);
  const [b, c] = [button(g, 11), button(g, 0)];
  const from = (p: Point) => Math.hypot(p.x - g.mark.x, p.y - g.mark.y);
  assert.ok(close(from(b), from(c)), "as far from B as from C");
  for (const x of g.buttons) {
    if (x !== b && x !== c) assert.ok(from(x) > from(b), `${x.pitchClass} nearer`);
    assert.ok(!inside(corners(g, x), g.mark), `in ${x.pitchClass}`);
  }
  assert.ok(g.mark.y > (b.y + c.y) / 2 && g.mark.y < g.strings[0].y, "under the seam, over the strings");
});

test("pitchOctAt gives every point of a hexagon its pitch class and of a string its C, with the cell's side", () => {
  const g = pitchOctLayout(WIDTH);
  for (const b of g.buttons) {
    // Its centre, and points just inside each corner and the middle of each edge.
    const points = [{ x: b.x, y: b.y }];
    for (const [i, c] of corners(g, b).entries()) {
      const d = corners(g, b)[(i + 1) % 6];
      for (const p of [c, { x: (c.x + d.x) / 2, y: (c.y + d.y) / 2 }]) points.push({ x: b.x + 0.98 * (p.x - b.x), y: b.y + 0.98 * (p.y - b.y) });
    }
    for (const p of points) assert.deepEqual(pitchOctAt(g, p), at(b), `${b.pitchClass} at ${p.x},${p.y}`);
  }
  for (const s of g.strings) {
    const side = s.side ? { side: s.side } : {};
    for (const p of [{ x: s.x + s.width / 2, y: s.y + s.height / 2 }, { x: s.x + 0.5, y: s.y + 0.5 }, { x: s.x + s.width - 0.5, y: s.y + s.height - 0.5 }]) {
      assert.deepEqual(pitchOctAt(g, p), { string: s.lowest, ...side });
    }
  }
});

test("pitchOctAt gives a point in a seam the nearer hexagon", () => {
  const g = pitchOctLayout(WIDTH);
  for (const [l, r] of [[10, 11], [4, 5], [9, 10]] as const) {
    const [a, b] = [button(g, l), button(g, r)];
    // Along the line between their centres: in the seam, a point nearer either.
    const along = (t: number) => ({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) });
    const middle = 0.5;
    if (l === 10) assert.ok(!g.buttons.some((x) => inside(corners(g, x), along(middle))), "the wider seam is a gap");
    assert.deepEqual(pitchOctAt(g, along(middle - 0.02)), at(a));
    assert.deepEqual(pitchOctAt(g, along(middle + 0.02)), at(b));
  }
});

test("pitchOctAt gives a point in the space between the hexagons and the strings, or the strum line, the nearer", () => {
  const line = pitchOctLayout(WIDTH, undefined, { strumLine: true });
  const g = pitchOctLayout(WIDTH);
  const gSharp = button(g, 8);
  const hexBottom = gSharp.y + Math.max(...g.hexagon.map((c) => c.y));
  const stringTop = g.strings[0].y;
  const space = stringTop - hexBottom;
  assert.ok(space > 0);
  assert.deepEqual(pitchOctAt(g, { x: gSharp.x, y: hexBottom + 0.25 * space }), { pitchClass: 8, side: "left" });
  // The string under G#'s centre, whichever it is (C4-B4's left cell at 360 wide).
  const under = g.strings.find((s) => s.x <= gSharp.x && gSharp.x <= s.x + s.width)!;
  assert.deepEqual(pitchOctAt(g, { x: gSharp.x, y: stringTop - 0.25 * space }), { string: under.lowest, side: "left" });
  assert.deepEqual(pitchOctAt(line, { x: gSharp.x, y: hexBottom + 0.25 * space }), { pitchClass: 8, side: "left" });
  assert.deepEqual(pitchOctAt(line, { x: gSharp.x, y: stringTop - 0.25 * space }), { string: 48 });
});

test("pitchOctAt gives a point just outside the face its nearest hexagon, and nothing in an empty corner beyond reach", () => {
  const g = pitchOctLayout(WIDTH);
  const w = g.hexWidth;
  // Just left of D, the face's leftmost hexagon on the top row, and just right of C#.
  const [d, cSharp] = [button(g, 2), button(g, 1)];
  assert.deepEqual(pitchOctAt(g, { x: d.x - 0.6 * w, y: d.y }), at(d));
  assert.deepEqual(pitchOctAt(g, { x: cSharp.x + 0.6 * w, y: cSharp.y }), at(cSharp));
  for (const p of [
    { x: 0, y: 0 },
    { x: WIDTH, y: 0 },
    { x: d.x - 0.8 * w, y: d.y },
    { x: WIDTH + 0.3 * w, y: g.height / 2 },
    { x: WIDTH / 2, y: g.height + 0.3 * w },
  ]) {
    assert.equal(pitchOctAt(g, p), undefined, `${p.x},${p.y}`);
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
const PITCH_OCT = pitchOctLayout(WIDTH);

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

test("pitchOctSvg draws every button once, every cell of a string and the mark once, in one self-contained SVG, in every face and every bundled notation, no two buttons alike in letters or large heads", () => {
  const strings = [48, 60, 72, 84, 72, 60, 48].map((c) => `string-${c}`);
  for (const id of PACKS) {
    for (const face of FACES) {
      const svg = pitchOctSvg(PITCH_OCT, notation(id), face, { key: C });
      assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="[^"]+">.*<\/svg>$/);
      const ids = pitchOctDrawings(svg).map(([key]) => key);
      assert.deepEqual(ids.sort(), [...range(0, 11).map(String), ...strings, "mark"].sort(), `${id}, ${face}`);
      assert.equal(svg.match(/class="mark"/g)?.length, 1, `${id}, ${face}`);
      // On the staff a button is told by its height there, its drawing about its centre the head and its ledgers alone.
      if (face !== "staff") assert.equal(new Set(buttonDrawings(svg).values()).size, 12, `${id}, ${face}`);
    }
  }
});

test("pitchOctWritten shows G# to G around the C at the staff's middle, C5 in every bundled pack", () => {
  for (const id of PACKS) {
    const n = notation(id);
    assert.equal(n.staff.midpoint, 12, id);
    assert.deepEqual(range(0, 11).map((pc) => pitchOctWritten(n, pc)), [72, 73, 74, 75, 76, 77, 78, 79, 68, 69, 70, 71]);
  }
  // A staff whose middle is not a C takes the C under it: D5's, C5.
  const kite = notation("kite-4-369");
  const d5: Notation = { ...kite, staff: { ...kite.staff, midpoint: 14 } };
  assert.deepEqual(range(0, 11).map((pc) => pitchOctWritten(d5, pc)), [72, 73, 74, 75, 76, 77, 78, 79, 68, 69, 70, 71]);
});

/** The staff face's semitone over the staff's middle at a height y of the PitchOct, from C's hexagon (C5, the middle). */
const semitoneAt = (y: number) => (button(PITCH_OCT, 0).y - y) / PITCH_OCT.semitone;
/** A semitone rounded to a thousandth, -0 as 0. */
const rounded = (s: number) => Math.round(s * 1000) / 1000 || 0;
/** Each `<line>` of a class in an SVG: its ends, height and thickness. */
const linesOf = (svg: string, cls: string) =>
  [...svg.matchAll(new RegExp(`<line class="${cls}" x1="([-\\d.]+)" y1="([-\\d.]+)" x2="([-\\d.]+)" y2="[-\\d.]+" [^>]*stroke-width="([\\d.]+)"`, "g"))].map(
    (m) => ({ x1: Number(m[1]), y: Number(m[2]), x2: Number(m[3]), thickness: Number(m[4]) }),
  );
const near = (a: number, b: number) => Math.abs(a - b) < 2e-3;

test("pitchOctSvg's staff face draws exactly the score's staff lines across the whole face, at the score's thickness", () => {
  for (const id of PACKS) {
    const n = notation(id);
    const svg = pitchOctSvg(PITCH_OCT, n, "staff", { key: C });
    const lines = linesOf(svg, "line");
    const score = quarterNoteScene(n, 72).staffLines;
    assert.deepEqual(lines.map((l) => rounded(semitoneAt(l.y))), score, id);
    for (const l of lines) {
      assert.ok(near(semitoneAt(l.y), Math.round(semitoneAt(l.y))), `${id}: a line between semitones`);
      assert.ok(l.x1 === 0 && near(l.x2, WIDTH), `${id}: from edge to edge`);
      assert.ok(near(l.thickness, 0.1 * n.staff.semitonesPerStaffSpace * PITCH_OCT.semitone), `${id}: ${l.thickness}`);
      assert.ok(l.y > 0 && l.y < PITCH_OCT.strings[0].y, `${id}: over the strings`);
    }
    // The lines are not cut at the buttons: no button draws one.
    for (const [, drawing] of buttonDrawings(svg)) assert.ok(!drawing.includes('class="line"'));
  }
});

test("pitchOctSvg's staff face draws each head at its pitch's height with the scene's ledgers, at the score's thickness", () => {
  for (const id of PACKS) {
    const n = notation(id);
    const space = n.staff.semitonesPerStaffSpace;
    for (const [pc, drawing] of buttonDrawings(pitchOctSvg(PITCH_OCT, n, "staff", { key: C }))) {
      const b = button(PITCH_OCT, pc);
      const scene = quarterNoteScene(n, pitchOctWritten(n, pc));
      const ledgers = linesOf(drawing, "ledger");
      assert.deepEqual(ledgers.map((l) => rounded(semitoneAt(b.y + l.y))), scene.ledgers, `${id}, ${pc}`);
      for (const l of ledgers) assert.ok(near(l.thickness, 0.2 * space * PITCH_OCT.semitone), `${id}, ${pc}`);
      const [x, y] = drawing.match(/<path d="[^"]+" fill="[^"]+"[^>]* transform="translate\(([-\d.]+) ([-\d.]+)\)/)!.slice(1).map(Number);
      assert.ok(x === 0 && near(semitoneAt(b.y + y), scene.head.y), `${id}, ${pc}: head at ${semitoneAt(b.y + y)}`);
    }
  }
});

test("pitchOctSvg's letters and large heads draw no staff line nor ledger", () => {
  for (const id of PACKS) {
    for (const face of ["letters", "heads"] as const) {
      const svg = pitchOctSvg(PITCH_OCT, notation(id), face, { key: C });
      assert.ok(!svg.includes("<line"), `${id}, ${face}`);
    }
  }
});

test("pitchOctSvg's hexagons are pale with white seams and no outline", () => {
  const svg = pitchOctSvg(PITCH_OCT, notation("kite-4-369"), "staff", { key: C });
  const faces = [...svg.matchAll(/<path class="face" [^>]*>/g)].map((m) => m[0]);
  assert.equal(faces.length, 12);
  for (const f of faces) assert.match(f, /fill="#(ececec|f5f5f5)" stroke="#ffffff"/);
  for (const [, drawing] of buttonDrawings(svg)) assert.ok(!drawing.includes("stroke=\"#8d8d8d\""));
});

test("pitchOctSvg's letters are on the pack's colours, filled for a solid head and outlined for a hollow one", () => {
  const n = notation("oval-4-369");
  for (const [pc, svg] of buttonDrawings(pitchOctSvg(PITCH_OCT, n, "letters", { key: C }))) {
    const head = resolveHead(n, pc, "crotchet");
    const colour = svg.match(/<path class="colour"[^>]*>/)![0];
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
    const colour = svg.match(/<path class="colour"[^>]*>/)![0];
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

test("pitchOctMarks follows each hexagon's outline: the pressed outline, the cover and the ring are hexagons about its centre", () => {
  const hexagon = (d: string) => d.split(/ L |M |Z/).map((p) => p.trim()).filter(Boolean).map((p) => p.split(" ").map(Number));
  const drawn = [...buttonDrawings(pitchOctMarks(PITCH_OCT, { pressed: { pitchClasses: [4] }, hint: 64, dimmed: [9] }))];
  assert.deepEqual(drawn.map(([pc]) => pc).sort((a, b) => a - b), [4, 9]);
  for (const [id, d] of drawn) {
    const paths = [...d.matchAll(/<path (?:class="hint" )?d="([^"]+)"/g)].map((m) => hexagon(m[1]));
    assert.ok(paths.length >= 1, id);
    for (const corners of paths) {
      assert.equal(corners.length, 6, id);
      // Each a scaled copy of the layout's hexagon about the centre.
      const k = Math.hypot(corners[0][0], corners[0][1]) / Math.hypot(PITCH_OCT.hexagon[0].x, PITCH_OCT.hexagon[0].y);
      corners.forEach(([x, y], i) => assert.ok(near(x, k * PITCH_OCT.hexagon[i].x) && near(y, k * PITCH_OCT.hexagon[i].y), id));
    }
  }
  assert.ok(!drawn.some(([, d]) => d.includes("<rect")), "no button marked with a box");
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

const LINE = pitchOctLayout(WIDTH, undefined, { strumLine: true });

test("pitchOctLayout's strum line is one cell across the whole bottom row, on neither side, the buttons as before", () => {
  assert.deepEqual(LINE.buttons, PITCH_OCT.buttons);
  assert.equal(LINE.strings.length, 1);
  const [line] = LINE.strings;
  assert.equal(line.side, undefined);
  assert.equal(line.lowest, 48);
  assert.ok(close(line.x, 0) && close(line.width, WIDTH));
  assert.ok(close(line.y, PITCH_OCT.strings[0].y) && close(line.height, PITCH_OCT.strings[0].height));
  // Each string's octave kept where its string stands, mirrored as the strings are.
  assert.deepEqual(LINE.behind!.map((b) => b.lowest), [48, 60, 72, 84, 72, 60, 48]);
  LINE.behind!.forEach((b, i) => assert.ok(close(b.x, PITCH_OCT.strings[i].x + PITCH_OCT.strings[i].width / 2)));
  assert.equal(PITCH_OCT.behind, undefined);
});

test("pitchOctAt gives a touch anywhere on the strum line, either end too, as the line, with no side", () => {
  const bottom = LINE.height - 1;
  for (const x of [1, WIDTH / 4, WIDTH / 2, WIDTH - 1]) {
    assert.deepEqual(pitchOctAt(LINE, { x, y: bottom }), { string: 48 }, `${x}`);
  }
  assert.deepEqual(pitchOctAt(LINE, button(LINE, 0)), { pitchClass: 0, side: "right" });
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
  // A wide band, at least four fifths of a string's height, never a thin line a staff's could be taken for.
  const height = Number(drawing.match(/<rect [^>]*height="([\d.]+)"/)![1]);
  assert.ok(height >= 0.8 * PITCH_OCT.strings[0].height, `${height}`);
  // Pressed, the line keeps its grey numbers.
  const pressed = pitchOctDrawings(pitchOctMarks(LINE, { pressed: { strings: [48] } }));
  assert.deepEqual(pressed.map(([key]) => key), ["string-48"]);
  assert.equal(pressed[0][1].match(/fill="#b0b0b0"/g)?.length, 7);
});
