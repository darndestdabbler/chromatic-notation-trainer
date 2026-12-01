import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DOWNBEAT_PEAK,
  GRAPH_FLASH,
  GRAPH_GREY,
  GRAPH_LIT,
  HELD_PEAK,
  parsePhrase,
  rhythmGraph,
  rhythmGraphSvg,
  START_PEAK,
  SUSTAIN_HEIGHT,
} from "../../src/index.ts";

const graphOf = (bars: string) => rhythmGraph(parsePhrase(`\\time 4/4 \\key c \\major ${bars}`));
/** The notes' spans as [start, end] rows. */
const spans = (bars: string) => graphOf(bars).notes.map((note) => [note.start, note.end]);

/** A bar's graph 400 by 40 pixels: 100 pixels a beat, the baseline at 20. */
const svgOf = (bars: string, playhead: number | null = null) => {
  const graph = graphOf(bars);
  return rhythmGraphSvg(graph, graph.beats * 100, 40, playhead);
};

/** Every element of an SVG of the given class, with its attributes. */
function parts(svg: string, kind: string): Record<string, string>[] {
  return [...svg.matchAll(new RegExp(`<(?:rect|line|circle|path) class="${kind}"([^>]*)/>`, "g"))].map((m) =>
    Object.fromEntries([...m[1].matchAll(/([\w-]+)="([^"]*)"/g)].map((a) => [a[1], a[2]])),
  );
}

/** The waveform's bars, lit or not, as their centre in beats (at 100 pixels a beat) and their half-height in pixels. */
const bars = (svg: string) =>
  [...parts(svg, "bar"), ...parts(svg, "lit")]
    .map((r) => ({ beat: (Number(r.x) + Number(r.width) / 2) / 100, reach: Number(r.height) / 2, y: Number(r.y) }))
    .sort((a, b) => a.beat - b.beat);

/** The tallest bar whose centre is in [from, to) beats. */
const tallest = (svg: string, from: number, to: number) =>
  Math.max(...bars(svg).filter((b) => b.beat >= from - 1e-6 && b.beat < to - 1e-6).map((b) => b.reach));

test("the envelope's heights fall from the downbeat's peak to another start's to a held beat's bump to the sustain", () => {
  assert.ok(1 > DOWNBEAT_PEAK);
  assert.ok(DOWNBEAT_PEAK > START_PEAK);
  assert.ok(START_PEAK > HELD_PEAK);
  assert.ok(HELD_PEAK > SUSTAIN_HEIGHT);
  assert.ok(SUSTAIN_HEIGHT > 0);
});

test("rhythmGraph gives each note's span in beats, two notes of one pitch as two", () => {
  const graph = graphOf("c'1");
  assert.equal(graph.beats, 4);
  assert.equal(graph.beatsPerBar, 4);
  assert.deepEqual(spans("c'1"), [[0, 4]]);
  assert.deepEqual(spans("c'2 c'2"), [[0, 2], [2, 4]]);
  assert.deepEqual(spans("c'8 d'8 e'2."), [[0, 0.5], [0.5, 1], [1, 4]]);
  assert.equal(graphOf("c'4 d'4 e'4 f'4 | g'4 a'4 b'4 c''4").beats, 8);
  assert.equal(rhythmGraph(parsePhrase("\\time 3/8 \\key c \\major c'8 d'8 e'8")).beats, 3);
});

test("rhythmGraph gives a rest nothing, and a tie lengthens the note before it", () => {
  assert.deepEqual(spans("r4 c'2 ~ c'4"), [[1, 4]]);
  assert.deepEqual(spans("r4 c'2 r4"), [[1, 3]]);
});

test("rhythmGraphSvg draws the grid: a baseline, a tall tick on every beat and a short one on every half beat", () => {
  const svg = svgOf("c'1");
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 400 40" width="400" height="40">/);
  assert.deepEqual(parts(svg, "baseline").map((l) => [l.x1, l.x2, l.y1, l.y2]), [["0", "400", "20", "20"]]);
  const ticks = parts(svg, "tick");
  const halves = parts(svg, "half-tick");
  assert.deepEqual(ticks.map((t) => Number(t.x1)), [0, 100, 200, 300, 400]);
  assert.deepEqual(halves.map((t) => Number(t.x1)), [50, 150, 250, 350]);
  const reach = (l: Record<string, string>) => Number(l.y2) - Number(l.y1);
  assert.ok(reach(ticks[0]) > 2 * reach(halves[0]));
  for (const l of [...ticks, ...halves]) {
    assert.equal(Number(l.y1) + Number(l.y2), 40, "symmetric about the baseline");
    assert.equal(l.stroke, GRAPH_GREY);
  }
});

test("rhythmGraphSvg draws bars only where a note sounds, symmetric about the baseline, and the grid alone elsewhere", () => {
  const svg = svgOf("r4 c'2 r4");
  const drawn = bars(svg);
  // Bars at a fixed pitch: 25 a beat at 100 pixels a beat, over the two beats the half note sounds.
  assert.equal(drawn.length, 50);
  assert.ok(drawn.every((b) => b.beat >= 1 - 1e-6 && b.beat < 3));
  for (const b of drawn) {
    assert.ok(b.reach > 0 && b.reach < 20);
    assert.ok(Math.abs(b.y + b.reach - 20) < 0.002, "centred on the baseline");
  }
  const rest = svgOf("r1");
  assert.deepEqual(bars(rest), []);
  assert.deepEqual(parts(rest, "knockout"), []);
  assert.equal(parts(rest, "tick").length, 5);
});

test("rhythmGraphSvg peaks at each note's start, taller than a held beat's bump, the bar's first beat the tallest", () => {
  // Two halves: starts on beats 0 and 2, each held through the beat after.
  const halves = svgOf("c'2 c'2");
  assert.ok(tallest(halves, 0, 0.5) > tallest(halves, 2, 2.5), "the downbeat's peak the tallest");
  for (const held of [1, 3]) {
    assert.ok(tallest(halves, 2, 2.5) > tallest(halves, held - 0.1, held + 0.5), `the start above beat ${held}'s bump`);
    assert.ok(tallest(halves, held - 0.1, held + 0.5) > tallest(halves, held - 0.5, held - 0.2), `a bump on beat ${held}`);
  }
  // The start's peak tapers back to the sustain level.
  assert.ok(tallest(halves, 0, 0.1) > 2 * tallest(halves, 0.7, 0.9));
  // The two-bar scale: each bar's first beat taller than every other start.
  const scale = svgOf("c'4 d'4 e'4 f'4 | g'4 a'4 b'4 c''4");
  for (const downbeat of [0, 4]) {
    for (const other of [1, 2, 3, 5, 6, 7]) {
      assert.ok(tallest(scale, downbeat, downbeat + 0.25) > tallest(scale, other, other + 0.25));
    }
  }
});

test("rhythmGraphSvg draws the same bars on every call", () => {
  const phrase = "c'4 d'4 e'2";
  assert.equal(svgOf(phrase), svgOf(phrase));
  assert.equal(svgOf(phrase, 1.3), svgOf(phrase, 1.3));
  // The jitter makes the held bars uneven.
  const sustained = bars(svgOf("c'1")).filter((b) => b.beat > 1.5 && b.beat < 1.9).map((b) => b.reach);
  assert.ok(new Set(sustained).size > 1);
});

test("rhythmGraphSvg with no playhead lights nothing and draws no ball and no flash", () => {
  const svg = svgOf("r4 c'2.");
  assert.deepEqual(parts(svg, "lit"), []);
  assert.deepEqual(parts(svg, "ball"), []);
  assert.deepEqual(parts(svg, "flash"), []);
  assert.ok(parts(svg, "bar").every((r) => r.fill === GRAPH_GREY));
});

test("rhythmGraphSvg lights the three bars under a playhead inside a note, with no ball", () => {
  // At 100 pixels a beat the bars are 4 pixels apart: the one nearest the playhead and one either side.
  const svg = svgOf("c'1", 1.52);
  const lit = parts(svg, "lit");
  assert.equal(lit.length, 3);
  assert.ok(lit.every((r) => r.fill === GRAPH_LIT));
  const centres = lit.map((r) => Number(r.x) + Number(r.width) / 2);
  assert.deepEqual(centres.map((c) => Math.round(c)), [148, 152, 156]);
  assert.deepEqual(parts(svg, "ball"), []);
  // The whole waveform is still drawn.
  assert.equal(bars(svg).length, 100);
});

test("rhythmGraphSvg lights three bars at a note's very start and end too, all inside the sounding note", () => {
  // A whole note's bars are at 0, 4 ... 396 pixels: its first three at its start, its last three at its end.
  const litAt = (playhead: number) =>
    parts(svgOf("c'1", playhead), "lit").map((r) => Math.round(Number(r.x) + Number(r.width) / 2));
  assert.deepEqual(litAt(0), [0, 4, 8]);
  assert.deepEqual(litAt(3.99), [388, 392, 396]);
  // At the start of a note after another, none of the note before is lit.
  const lit = parts(svgOf("c'2 d'2", 2), "lit").map((r) => Math.round(Number(r.x) + Number(r.width) / 2));
  assert.deepEqual(lit, [200, 204, 208]);
});

test("rhythmGraphSvg draws each bar at a beat inside its note, where a note's start falls between two bars", () => {
  // In 2/2 an eighth is a quarter of a beat: the note sounds from 0.25 to 0.5 beats. At 20 pixels a beat there are
  // five bars a beat, at 0, 0.2, 0.4 ...: only the one at 0.4 is inside the note.
  const graph = rhythmGraph(parsePhrase("\\time 2/2 \\key c \\major r8 c'8 r4 r2"));
  assert.deepEqual(graph.notes, [{ start: 0.25, end: 0.5 }]);
  const svg = rhythmGraphSvg(graph, graph.beats * 20, 40);
  const centres = parts(svg, "bar").map((r) => (Number(r.x) + Number(r.width) / 2) / 20);
  assert.ok(centres.length > 0);
  for (const beat of centres) assert.ok(beat >= 0.25 && beat < 0.5, `a bar at ${beat} beats`);
});

test("rhythmGraphSvg draws a hollow ball on the baseline at a playhead in a rest, and lights no bar", () => {
  const svg = svgOf("r4 c'2.", 0.5);
  assert.deepEqual(parts(svg, "lit"), []);
  const [ball] = parts(svg, "ball");
  assert.equal(Number(ball.cx), 50);
  assert.equal(Number(ball.cy), 20);
  assert.equal(ball.fill, "#ffffff");
  assert.equal(ball.stroke, GRAPH_LIT);
  // Nothing at or past the graph's end.
  assert.deepEqual(parts(svgOf("c'2 r2", 4), "ball"), []);
});

test("rhythmGraphSvg flashes behind a note's start as the playhead reaches it, faded a beat later", () => {
  const at = (playhead: number) => parts(svgOf("c'4 d'4 e'2", playhead), "flash");
  const [on] = at(1);
  assert.equal(Number(on.x), 90);
  assert.equal(on.fill, GRAPH_FLASH);
  const peak = Number(on.opacity);
  assert.ok(peak > 0);
  const [fading] = at(1.3);
  assert.equal(Number(fading.x), 90);
  assert.ok(Number(fading.opacity) < peak && Number(fading.opacity) > 0);
  // A beat later the flash at beat 1 is gone, and beat 2's is on.
  assert.deepEqual(at(2).map((f) => Number(f.x)), [190]);
  // Before a start, even just before it, nothing.
  assert.deepEqual(parts(svgOf("r4 c'2.", 0.5), "flash"), []);
  assert.deepEqual(parts(svgOf("r4 c'2.", 0.97), "flash"), []);
  assert.deepEqual(parts(svgOf("r4 c'2.", 0.9999), "flash"), []);
  // Just before beat 1: beat 0's flash faded and beat 1's not yet on.
  assert.deepEqual(at(0.99), []);
  // The flash is behind the bars.
  const svg = svgOf("c'4 d'4 e'2", 1);
  assert.ok(svg.indexOf('class="flash"') < svg.indexOf('class="bar"'));
});
