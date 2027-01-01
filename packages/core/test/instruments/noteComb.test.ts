import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  NOTE_COMB_LOWEST,
  NOTE_COMB_PULL,
  noteCombAt,
  noteCombLayout,
  noteCombMarks,
  noteCombSvg,
  type NoteComb,
} from "../../src/instruments/noteComb.ts";
import type { TouchFace } from "../../src/instruments/touch.ts";
import { loadNotation, type Notation } from "../../src/pack/notation.ts";
import { quarterNoteScene } from "../../src/notation/scene.ts";
import { majorKey } from "../../src/curriculum/key.ts";
import { PACKS } from "../packs.ts";

const close = (a: number, b: number, within = 1e-9) => Math.abs(a - b) < within;
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

// ---- The NoteComb laid out --------------------------------------------------

/** A 360-wide phone's column, the NoteComb across it. */
const WIDTH = 360;
const COMB = noteCombLayout(WIDTH);
type Point = { x: number; y: number };
/** A hexagon's corners in their places. */
const corners = (g: NoteComb, c: Point) => g.hexagon.map((k) => ({ x: c.x + k.x, y: c.y + k.y }));
/** Whether a point is inside a convex polygon, its edges included. */
const inside = (poly: Point[], p: Point) => {
  const crosses = poly.map((a, i) => {
    const b = poly[(i + 1) % poly.length];
    return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
  });
  return crosses.every((c) => c >= -1e-9) || crosses.every((c) => c <= 1e-9);
};
const cell = (g: NoteComb, pitch: number) => g.cells.find((c) => c.pitch === pitch)!;
const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

test("noteCombLayout lays thirty regular hexagons, pitches F#3 to B5 each once, pointed at top and bottom, at least 48 wide and no taller than 280, inside the box and apart", () => {
  const g = COMB;
  assert.equal(NOTE_COMB_LOWEST, 54);
  assert.equal(g.width, WIDTH);
  assert.deepEqual(g.cells.map((c) => c.pitch).sort((a, b) => a - b), range(54, 83));
  assert.ok(g.hexWidth >= 48, `${g.hexWidth}`);
  assert.ok(g.height <= 280, `${g.height}`);
  const sides = g.hexagon.map((a, i) => apart(a, g.hexagon[(i + 1) % 6]));
  for (const s of sides) assert.ok(close(s, g.hexWidth / Math.sqrt(3)), "a regular hexagon");
  const [top, bottom] = [g.hexagon.reduce((a, b) => (b.y < a.y ? b : a)), g.hexagon.reduce((a, b) => (b.y > a.y ? b : a))];
  assert.ok(Math.abs(top.x) < 0.15 * g.hexWidth && close(top.x, -bottom.x), "pointed at top and bottom");
  const all = g.cells.flatMap((c) => corners(g, c));
  for (const p of all) assert.ok(p.x >= -1e-9 && p.x <= WIDTH + 1e-9 && p.y >= -1e-9 && p.y <= g.height + 1e-9);
  // The height is the rows' alone: the face touches its box on every side.
  assert.ok(close(Math.min(...all.map((p) => p.y)), 0) && close(Math.max(...all.map((p) => p.y)), g.height));
  for (const [i, a] of g.cells.entries()) {
    for (const b of g.cells.slice(i + 1)) assert.ok(apart(a, b) >= g.hexWidth - 1e-9, `${a.pitch} and ${b.pitch} overlap`);
  }
});

test("noteCombLayout climbs one semitone's height each step along a row and twelve two rows up, within a hundredth of a point", () => {
  for (const lowest of [54, 60]) {
    const g = noteCombLayout(WIDTH, lowest);
    assert.ok(g.semitone > 0.1 * g.hexWidth, `${g.semitone}`);
    for (let r = 0; r < 5; r++) {
      for (let i = 1; i < 6; i++) {
        const [a, b] = [cell(g, lowest + 6 * r + i - 1), cell(g, lowest + 6 * r + i)];
        assert.ok(close(a.y - b.y, g.semitone, 0.01), `${a.pitch} to ${b.pitch}`);
        assert.ok(b.x > a.x);
      }
    }
    for (const c of g.cells.filter((c) => c.pitch + 12 < lowest + 30)) {
      assert.ok(close(c.y - cell(g, c.pitch + 12).y, 12 * g.semitone, 0.01), `${c.pitch} to its octave`);
    }
  }
});

test("noteCombLayout puts an octave's two hexagons one over the other along the honeycomb's own upright", () => {
  const g = COMB;
  // The upright: from a hexagon's centre to its top point.
  const up = g.hexagon.reduce((a, b) => (b.y < a.y ? b : a));
  for (const c of g.cells.filter((c) => c.pitch + 12 <= 83)) {
    const o = cell(g, c.pitch + 12);
    const [dx, dy] = [o.x - c.x, o.y - c.y];
    assert.ok(close(dx * up.y - dy * up.x, 0, 1e-6) && dx * up.x + dy * up.y > 0, `${c.pitch} under ${o.pitch}`);
    assert.ok(close(Math.hypot(dx, dy), Math.sqrt(3) * g.hexWidth, 1e-6), `${c.pitch}: two rows up`);
  }
});

test("noteCombLayout stands a row on C half a hexagon right of a row on F#, each hexagon beside the next a semitone up, the seam between the halves about 4 points wider", () => {
  const g = COMB;
  // C4, the second row's first, sits over F#3 and G3; F#4, the third's, over C4 alone.
  assert.ok(close(apart(cell(g, 60), cell(g, 54)), g.hexWidth) && close(apart(cell(g, 60), cell(g, 55)), g.hexWidth));
  assert.ok(close(apart(cell(g, 66), cell(g, 60)), g.hexWidth) && cell(g, 66).x < cell(g, 60).x);
  for (const r of range(0, 4)) {
    for (const i of [1, 2, 4, 5]) assert.ok(close(apart(cell(g, 54 + 6 * r + i - 1), cell(g, 54 + 6 * r + i)), g.hexWidth));
    const wider = apart(cell(g, 54 + 6 * r + 2), cell(g, 54 + 6 * r + 3)) - g.hexWidth;
    assert.ok(wider > 3 && wider < 5, `row ${r}: ${wider}`);
  }
});

test("noteCombLayout takes a C4 as its lowest, C4 to F6, and refuses a lowest neither C nor F#", () => {
  const g = noteCombLayout(WIDTH, 60);
  assert.deepEqual(g.cells.map((c) => c.pitch).sort((a, b) => a - b), range(60, 89));
  assert.equal(noteCombLayout(WIDTH, 66).cells.length, 30);
  for (const lowest of [55, 61, 59, 54.5]) assert.throws(() => noteCombLayout(WIDTH, lowest), RangeError, `${lowest}`);
});

test("noteCombAt gives every point of a hexagon its pitch", () => {
  const g = COMB;
  for (const c of g.cells) {
    // Its centre, and points just inside each corner and the middle of each edge.
    const points: Point[] = [{ x: c.x, y: c.y }];
    for (const [i, k] of corners(g, c).entries()) {
      const d = corners(g, c)[(i + 1) % 6];
      for (const p of [k, { x: (k.x + d.x) / 2, y: (k.y + d.y) / 2 }]) points.push({ x: c.x + 0.98 * (p.x - c.x), y: c.y + 0.98 * (p.y - c.y) });
    }
    for (const p of points) assert.equal(noteCombAt(g, p), c.pitch, `${c.pitch} at ${p.x},${p.y}`);
  }
});

test("noteCombAt gives a point in a seam the nearer hexagon", () => {
  const g = COMB;
  for (const [l, r] of [[56, 57], [55, 56], [74, 75], [60, 66]] as const) {
    const [a, b] = [cell(g, l), cell(g, r)];
    const along = (t: number) => ({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) });
    if (l === 56) assert.ok(!g.cells.some((x) => inside(corners(g, x), along(0.5))), "the wider seam is a gap");
    assert.equal(noteCombAt(g, along(0.48)), l);
    assert.equal(noteCombAt(g, along(0.52)), r);
  }
});

test("noteCombAt gives a point within a quarter of a hexagon's width outside the face its nearest, and nothing farther off", () => {
  const g = COMB;
  const w = g.hexWidth;
  const leftmost = g.cells.reduce((a, b) => (b.x < a.x ? b : a));
  const rightmost = g.cells.reduce((a, b) => (b.x > a.x ? b : a));
  assert.equal(noteCombAt(g, { x: leftmost.x - 0.6 * w, y: leftmost.y }), leftmost.pitch);
  assert.equal(noteCombAt(g, { x: rightmost.x + 0.6 * w, y: rightmost.y }), rightmost.pitch);
  for (const p of [
    { x: leftmost.x - 0.8 * w, y: leftmost.y },
    { x: WIDTH + 0.3 * w, y: rightmost.y },
    { x: WIDTH / 2, y: g.height + 0.3 * w },
    { x: WIDTH / 2, y: -0.3 * w },
  ]) {
    assert.equal(noteCombAt(g, p), undefined, `${p.x},${p.y}`);
  }
});

test("noteCombAt gives no hexagon for a place that is not a number", () => {
  const { x, y } = COMB.cells[0];
  for (const p of [{ x: NaN, y: NaN }, { x: NaN, y }, { x, y: NaN }]) assert.equal(noteCombAt(COMB, p), undefined, `${p.x},${p.y}`);
});

// ---- The NoteComb drawn -----------------------------------------------------

const notation = (id: string): Notation =>
  loadNotation(
    JSON.parse(readFileSync(join(import.meta.dirname, "..", "..", "fixtures", "packs", id, `${id}-config.json`), "utf8")),
  );
const FACES: TouchFace[] = ["staff", "letters", "heads"];
const C = majorKey("C");
const pitchClass = (m: number) => ((m % 12) + 12) % 12;

/** Each hexagon's drawing in order: its pitch, its place and its drawing. */
const drawings = (svg: string) =>
  [...svg.matchAll(/<g id="note-comb-(\d+)" transform="translate\(([-\d.]+) ([-\d.]+)\)">(.*?)<\/g>(?=<g id="note-comb-|<line class="pull"|<\/svg>)/g)].map(
    (m) => ({ pitch: Number(m[1]), x: Number(m[2]), y: Number(m[3]), drawing: m[4] }),
  );
/** The written pitch whose own height is y on the face. */
const pitchAt = (y: number) => COMB.lowest + (COMB.base - y) / COMB.semitone;
/** A pitch rounded to a thousandth, -0 as 0. */
const rounded = (s: number) => Math.round(s * 1000) / 1000 || 0;
const near = (a: number, b: number) => Math.abs(a - b) < 2e-3;
/** Each `<line>` of a class in an SVG: its ends, height and thickness. */
const linesOf = (svg: string, cls: string) =>
  [...svg.matchAll(new RegExp(`<line class="${cls}" x1="([-\\d.]+)" y1="([-\\d.]+)" x2="([-\\d.]+)" y2="[-\\d.]+" [^>]*stroke-width="([\\d.]+)"`, "g"))].map(
    (m) => ({ x1: Number(m[1]), y: Number(m[2]), x2: Number(m[3]), thickness: Number(m[4]) }),
  );

test("noteCombSvg draws every hexagon once, in its place, in one self-contained SVG, in every face and every bundled notation", () => {
  for (const id of PACKS) {
    for (const face of FACES) {
      const svg = noteCombSvg(COMB, notation(id), face, { key: C });
      assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="[^"]+">.*<\/svg>$/);
      const drawn = drawings(svg);
      assert.deepEqual(drawn.map((d) => d.pitch).sort((a, b) => a - b), range(54, 83), `${id}, ${face}`);
      for (const d of drawn) assert.ok(near(d.x, cell(COMB, d.pitch).x) && near(d.y, cell(COMB, d.pitch).y), `${id}, ${face}: ${d.pitch}`);
    }
  }
});

/** An SVG's viewBox: its left, top, width and height. */
const viewBox = (svg: string) => svg.match(/viewBox="([^"]+)"/)![1].split(" ").map(Number);

/** The lines the face drew before session 113, a line only at a pitch one of its hexagons has, and the bottom group's lines under F#3 it now adds. */
const UNDER: Record<string, number[]> = {
  "kite-4-369": [51],
  "oval-4-369": [51],
  "oval-3-369": [51],
  "oval-2-3579": [51, 53],
  "oval-3-3579": [51, 53],
  "oval-3-48": [52],
  "oval-4-48": [52],
  "heart-4-369": [51],
  "para-3-3579": [51, 53],
};

test("noteCombSvg's staff face draws every line group it reaches whole, the bottom group's lowest line among them, edge to edge, at the score's thickness, inside its frame", () => {
  for (const id of PACKS) {
    const n = notation(id);
    const { midpoint, semitonePattern } = n.staff;
    const svg = noteCombSvg(COMB, n, "staff", { key: C });
    const lines = linesOf(svg, "line");
    const pattern = semitonePattern.map(pitchClass);
    const onHexagons = range(54, 83).filter((m) => pattern.includes(pitchClass(m - 60)));
    const expected = [...UNDER[id], ...onHexagons];
    assert.deepEqual(lines.map((l) => rounded(pitchAt(l.y))), expected, id);
    // Each group whole: the pattern in each octave a line is drawn in, every line of it.
    const groups = new Set(expected.map((m) => Math.floor((m - 60 - Math.min(...semitonePattern)) / 12)));
    for (const g of groups) {
      for (const s of semitonePattern) assert.ok(expected.includes(60 + 12 * g + s), `${id}: ${60 + 12 * g + s} missing`);
    }
    // The score's own staff among them, and its pattern an octave under it in the bottom row.
    const score = quarterNoteScene(n, 72).staffLines.map((s) => s + midpoint + 60);
    assert.deepEqual(expected.filter((m) => m >= 60), score, id);
    const [, top, , height] = viewBox(svg);
    for (const l of lines) {
      assert.ok(l.x1 === 0 && near(l.x2, WIDTH), `${id}: from edge to edge`);
      assert.ok(near(l.thickness, 0.3 * COMB.semitone), `${id}: ${l.thickness}`);
      assert.ok(l.y - l.thickness / 2 >= top && l.y + l.thickness / 2 <= top + height, `${id}: ${pitchAt(l.y)} outside the frame`);
    }
    for (const d of drawings(svg)) assert.ok(!d.drawing.includes('class="line"'), `${id}: ${d.pitch} draws a line`);
  }
});

test("noteCombSvg grows its frame to hold a line under the hexagons, in every face, the hexagons unmoved, and noteCombMarks given the pack shares it", () => {
  // A staff with a line on C: the bottom group, C3 to A3, reaches F#3, and C3 lies under every hexagon.
  const kite = notation("kite-4-369");
  const low = { ...kite, staff: { ...kite.staff, semitonePattern: [0, 3, 6, 9] } };
  const box = viewBox(noteCombMarks(COMB, {}));
  const svg = noteCombSvg(COMB, low, "staff", { key: C });
  const c3 = linesOf(svg, "line").find((l) => rounded(pitchAt(l.y)) === 48)!;
  assert.ok(c3.y > COMB.height, "C3 under the hexagons");
  const [left, top, width, height] = viewBox(svg);
  assert.deepEqual([left, top, width], box.slice(0, 3));
  assert.ok(top + height >= c3.y && height > box[3], `${top + height} holds ${c3.y}`);
  for (const face of FACES) {
    const drawn = noteCombSvg(COMB, low, face, { key: C });
    assert.deepEqual(viewBox(drawn), [left, top, width, height], face);
    for (const d of drawings(drawn)) assert.ok(near(d.x, cell(COMB, d.pitch).x) && near(d.y, cell(COMB, d.pitch).y), `${face}: ${d.pitch}`);
  }
  assert.deepEqual(viewBox(noteCombMarks(COMB, { notation: low, hint: 60 })), [left, top, width, height]);
});

test("noteCombSvg's staff face draws each head at its pitch's height, a quarter of a semitone off its hexagon's centre, with the scene's ledgers", () => {
  for (const id of PACKS) {
    const n = notation(id);
    const { midpoint } = n.staff;
    for (const d of drawings(noteCombSvg(COMB, n, "staff", { key: C }))) {
      const scene = quarterNoteScene(n, d.pitch);
      const over = (y: number) => pitchAt(d.y + y) - 60 - midpoint;
      const ledgers = linesOf(d.drawing, "ledger");
      assert.deepEqual(ledgers.map((l) => rounded(over(l.y))), scene.ledgers, `${id}, ${d.pitch}`);
      for (const l of ledgers) assert.ok(near(l.thickness, 0.6 * COMB.semitone), `${id}, ${d.pitch}`);
      const [x, y] = d.drawing.match(/<path d="[^"]+" fill="[^"]+"[^>]* transform="translate\(([-\d.]+) ([-\d.]+)\)/)!.slice(1).map(Number);
      assert.ok(x === 0 && near(over(y), scene.head.y), `${id}, ${d.pitch}: head at ${over(y)}`);
      // The pitch's own height a quarter of a semitone off the centre: under it in a row on C, over it in a row on F#.
      const off = pitchAt(d.y) - d.pitch;
      const onC = pitchClass(d.pitch - ((d.pitch - COMB.lowest) % 6)) === 0;
      assert.ok(near(off, onC ? 0.25 : -0.25), `${id}, ${d.pitch}: ${off}`);
    }
  }
});

test("noteCombSvg's staff face draws no ledger for Kite 4-369, and the 3-6-9 staff in every octave from E-flat 3", () => {
  const n = notation("kite-4-369");
  const svg = noteCombSvg(COMB, n, "staff", { key: C });
  assert.deepEqual(linesOf(svg, "ledger"), []);
  assert.deepEqual(linesOf(svg, "line").map((l) => rounded(pitchAt(l.y))), [51, 54, 57, 63, 66, 69, 75, 78, 81]);
});

test("noteCombSvg's letters and large heads draw no staff line nor ledger", () => {
  for (const id of PACKS) {
    for (const face of ["letters", "heads"] as const) {
      assert.ok(!noteCombSvg(COMB, notation(id), face, { key: C }).includes("<line"), `${id}, ${face}`);
    }
  }
});

test("noteCombSvg's hexagons are pale with white seams and no outline", () => {
  const svg = noteCombSvg(COMB, notation("kite-4-369"), "staff", { key: C });
  const faces = [...svg.matchAll(/<path class="face" [^>]*>/g)].map((m) => m[0]);
  assert.equal(faces.length, 30);
  for (const f of faces) assert.match(f, /fill="#(ececec|f5f5f5)" stroke="#ffffff"/);
});

test("noteCombMarks draws nothing when given nothing, in noteCombSvg's own frame for every bundled pack", () => {
  const marks = noteCombMarks(COMB, {});
  assert.deepEqual(drawings(marks), []);
  for (const id of PACKS) {
    const drawn = viewBox(noteCombSvg(COMB, notation(id), "staff", { key: C }));
    assert.deepEqual(viewBox(marks), drawn, id);
    assert.deepEqual(viewBox(noteCombMarks(COMB, { notation: notation(id) })), drawn, id);
  }
});

test("noteCombMarks draws each mark on its own hexagon: pressed and chosen pitches, the hint, and each dimmed pitch, no other of its pitch class", () => {
  const drawn = drawings(noteCombMarks(COMB, { pressed: [60], chosen: [62], hint: 64, dimmed: [57, 69, 81] }));
  assert.deepEqual(drawn.map((d) => d.pitch).sort((a, b) => a - b), [57, 60, 62, 64, 69, 81]);
  // One A dimmed, the others not.
  assert.deepEqual(drawings(noteCombMarks(COMB, { dimmed: [69] })).map((d) => d.pitch), [69]);
  for (const d of drawn) assert.ok(near(d.x, cell(COMB, d.pitch).x) && near(d.y, cell(COMB, d.pitch).y), `${d.pitch}`);
  const of = (pitch: number) => drawn.find((d) => d.pitch === pitch)!.drawing;
  assert.match(of(60), /fill="#bbdefb"/);
  assert.match(of(62), /class="chosen"[^>]*stroke="#6f5a3a"/);
  assert.match(of(64), /class="hint"/);
  for (const p of [57, 69, 81]) assert.match(of(p), /fill-opacity="0\.7"/);
  for (const d of drawn) {
    assert.equal(d.drawing.includes('class="hint"'), d.pitch === 64, `${d.pitch}`);
    assert.equal(d.drawing.includes('class="chosen"'), d.pitch === 62, `${d.pitch}`);
  }
});

test("noteCombMarks' hint outside the face draws nothing", () => {
  for (const hint of [53, 84, 96]) {
    const marks = noteCombMarks(COMB, { hint });
    assert.deepEqual(drawings(marks), [], `${hint}`);
    assert.ok(!marks.includes('class="hint"'), `${hint}`);
  }
});

test("noteCombMarks draws a pull as a round-ended brown line from where the touch landed to where it is, thickening to the pull's distance", () => {
  const from = { x: 100, y: 100 };
  const pull = (length: number) => {
    const marks = noteCombMarks(COMB, { pull: { from, to: { x: from.x + length, y: from.y } } });
    assert.deepEqual(drawings(marks), []);
    const line = marks.match(/<line class="pull" [^>]*>/)![0];
    assert.match(line, /stroke="#6f5a3a"/);
    assert.match(line, /stroke-linecap="round"/);
    assert.match(line, new RegExp(`x1="100" y1="100" x2="${from.x + length}" y2="100"`));
    return Number(line.match(/stroke-width="([\d.]+)"/)![1]);
  };
  assert.equal(NOTE_COMB_PULL, 12);
  const [short, at, beyond] = [pull(4), pull(NOTE_COMB_PULL), pull(30)];
  assert.ok(short > 0 && short < at, `${short} < ${at}`);
  assert.equal(at, beyond);
});
