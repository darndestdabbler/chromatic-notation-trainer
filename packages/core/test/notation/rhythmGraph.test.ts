import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ATTACK_BEATS,
  BEAT_HEIGHT,
  DOWNBEAT_HEIGHT,
  parsePhrase,
  rhythmGraph,
  rhythmGraphSvg,
  SUSTAIN_HEIGHT,
} from "../../src/index.ts";

const graphOf = (bars: string) => rhythmGraph(parsePhrase(`\\time 4/4 \\key c \\major ${bars}`));
/** The columns as [start, end, height] rows. */
const columns = (bars: string) => graphOf(bars).columns.map((c) => [c.start, c.end, c.height]);

const A = ATTACK_BEATS;

test("rhythmGraph's heights fall from the downbeat's attack to another beat's to the sustain, all short of the edge", () => {
  assert.ok(1 > DOWNBEAT_HEIGHT);
  assert.ok(DOWNBEAT_HEIGHT > BEAT_HEIGHT);
  assert.ok(BEAT_HEIGHT > SUSTAIN_HEIGHT);
  assert.ok(SUSTAIN_HEIGHT > 0);
  assert.equal(ATTACK_BEATS, 0.25);
});

test("rhythmGraph draws a whole note as the downbeat's attack, then its sustain to the bar's end, with one start line", () => {
  const graph = graphOf("c'1");
  assert.equal(graph.beats, 4);
  assert.deepEqual(columns("c'1"), [
    [0, A, DOWNBEAT_HEIGHT],
    [A, 4, SUSTAIN_HEIGHT],
  ]);
  assert.deepEqual(graph.attacks, [0]);
});

test("rhythmGraph draws two halves of one pitch as two notes: two start lines, the downbeat's attack then another beat's", () => {
  assert.deepEqual(columns("c'2 c'2"), [
    [0, A, DOWNBEAT_HEIGHT],
    [A, 2, SUSTAIN_HEIGHT],
    [2, 2 + A, BEAT_HEIGHT],
    [2 + A, 4, SUSTAIN_HEIGHT],
  ]);
  assert.deepEqual(graphOf("c'2 c'2").attacks, [0, 2]);
});

test("rhythmGraph draws quarter-quarter-half with an attack on each of its three beats", () => {
  assert.deepEqual(columns("c'4 d'4 e'2"), [
    [0, A, DOWNBEAT_HEIGHT],
    [A, 1, SUSTAIN_HEIGHT],
    [1, 1 + A, BEAT_HEIGHT],
    [1 + A, 2, SUSTAIN_HEIGHT],
    [2, 2 + A, BEAT_HEIGHT],
    [2 + A, 4, SUSTAIN_HEIGHT],
  ]);
  assert.deepEqual(graphOf("c'4 d'4 e'2").attacks, [0, 1, 2]);
});

test("rhythmGraph draws four quarters as four attacks, the first the tallest", () => {
  const graph = graphOf("c'4 c'4 c'4 c'4");
  assert.deepEqual(graph.attacks, [0, 1, 2, 3]);
  assert.deepEqual(
    graph.columns.filter((c) => c.height !== SUSTAIN_HEIGHT).map((c) => [c.start, c.height]),
    [
      [0, DOWNBEAT_HEIGHT],
      [1, BEAT_HEIGHT],
      [2, BEAT_HEIGHT],
      [3, BEAT_HEIGHT],
    ],
  );
  assert.equal(graph.columns.at(-1)!.end, 4);
});

test("rhythmGraph draws the two-bar C major scale over eight beats, each bar's first beat the tallest", () => {
  const graph = graphOf("c'4 d'4 e'4 f'4 | g'4 a'4 b'4 c''4");
  assert.equal(graph.beats, 8);
  assert.deepEqual(graph.attacks, [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(
    graph.columns.filter((c) => c.height !== SUSTAIN_HEIGHT).map((c) => c.height),
    [0, 1, 2, 3, 4, 5, 6, 7].map((beat) => (beat % 4 === 0 ? DOWNBEAT_HEIGHT : BEAT_HEIGHT)),
  );
});

test("rhythmGraph gives an off-beat note a start line and no attack column, only its sustain", () => {
  const graph = graphOf("c'8 d'8 e'2.");
  assert.deepEqual(graph.attacks, [0, 0.5, 1]);
  assert.deepEqual(
    graph.columns.map((c) => [c.start, c.end, c.height]),
    [
      [0, A, DOWNBEAT_HEIGHT],
      [A, 0.5, SUSTAIN_HEIGHT],
      [0.5, 1, SUSTAIN_HEIGHT],
      [1, 1 + A, BEAT_HEIGHT],
      [1 + A, 4, SUSTAIN_HEIGHT],
    ],
  );
});

test("rhythmGraph gives a rest nothing, and a tie lengthens the note before it with no new attack", () => {
  const graph = graphOf("r4 c'2 ~ c'4");
  assert.deepEqual(graph.attacks, [1]);
  assert.deepEqual(
    graph.columns.map((c) => [c.start, c.end, c.height]),
    [
      [1, 1 + A, BEAT_HEIGHT],
      [1 + A, 4, SUSTAIN_HEIGHT],
    ],
  );
});

test("rhythmGraph ticks every beat, each bar's first strong", () => {
  assert.deepEqual(
    graphOf("c'1 | c'1").ticks,
    [0, 1, 2, 3, 4, 5, 6, 7].map((beat) => ({ beat, strong: beat % 4 === 0 })),
  );
  assert.deepEqual(
    rhythmGraph(parsePhrase("\\time 3/8 \\key c \\major c'8 d'8 e'8")).ticks,
    [
      { beat: 0, strong: true },
      { beat: 1, strong: false },
      { beat: 2, strong: false },
    ],
  );
});

/** Every element of an SVG of the given class, with its numeric attributes. */
function parts(svg: string, kind: string): Record<string, string>[] {
  return [...svg.matchAll(new RegExp(`<(?:rect|line) class="${kind}"([^>]*)/>`, "g"))].map((m) =>
    Object.fromEntries([...m[1].matchAll(/([\w-]+)="([^"]*)"/g)].map((a) => [a[1], a[2]])),
  );
}

test("rhythmGraphSvg draws at its width and height in its colour, every column symmetric about the axis", () => {
  const graph = graphOf("c'4 d'4 e'2");
  const svg = rhythmGraphSvg(graph, 400, 40, "#123456");
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 400 40" width="400" height="40">/);
  assert.equal([...svg.matchAll(/(?:fill|stroke)="([^"]+)"/g)].every((m) => m[1] === "#123456"), true);
  const axis = parts(svg, "axis");
  assert.deepEqual(axis.map((a) => [a.x1, a.x2, a.y1, a.y2]), [["0", "400", "20", "20"]]);
  const rects = parts(svg, "column");
  assert.equal(rects.length, graph.columns.length);
  rects.forEach((r, i) => {
    const top = Number(r.y);
    const bottom = top + Number(r.height);
    assert.equal(Math.round((20 - top) * 1000), Math.round((bottom - 20) * 1000), "symmetric");
    assert.equal(Math.round((bottom - top) * 1000), Math.round(2 * graph.columns[i].height * 20 * 1000));
    assert.equal(Number(r.x), graph.columns[i].start * 100);
  });
  // A start line at each attack, reaching beyond its column; a tick on each beat, the strong one the longest.
  assert.deepEqual(parts(svg, "attack").map((l) => Number(l.x1)), [0, 100, 200]);
  for (const l of parts(svg, "attack")) assert.equal(Number(l.y1) + Number(l.y2), 40);
  const ticks = parts(svg, "tick");
  assert.deepEqual(ticks.map((t) => Number(t.x1)), [0, 100, 200, 300]);
  const reach = (l: Record<string, string>) => Number(l.y2) - Number(l.y1);
  assert.ok(reach(ticks[0]) > reach(ticks[1]));
  assert.ok(Number(ticks[0]["stroke-width"]) > Number(ticks[1]["stroke-width"]));
  assert.ok(reach(ticks[1]) > 2 * DOWNBEAT_HEIGHT * 20);
});

test("rhythmGraphSvg draws only up to upTo beats: columns cut there, nothing past it", () => {
  const graph = graphOf("c'4 d'4 e'2");
  const svg = rhythmGraphSvg(graph, 400, 40, "#1565c0", 1.5);
  const rects = parts(svg, "column");
  assert.equal(Math.max(...rects.map((r) => Number(r.x) + Number(r.width))), 150);
  assert.deepEqual(parts(svg, "attack").map((l) => Number(l.x1)), [0, 100]);
  assert.deepEqual(parts(svg, "tick").map((t) => Number(t.x1)), [0, 100]);
  assert.equal(parts(svg, "axis")[0].x2, "150");
  // The whole graph by default, and no column at 0.
  assert.equal(rhythmGraphSvg(graph, 400, 40, "#000000", graph.beats), rhythmGraphSvg(graph, 400, 40, "#000000"));
  const start = rhythmGraphSvg(graph, 400, 40, "#000000", 0);
  assert.deepEqual(parts(start, "column"), []);
  assert.deepEqual(parts(start, "axis"), []);
});
