import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  DOWNBEAT_PEAK,
  GRAPH_FLASH,
  GRAPH_GREY,
  GRAPH_LIT,
  HELD_PEAK,
  loadNotation,
  parsePhrase,
  phraseScene,
  rhythmGraph,
  rhythmGraphSvg,
  START_PEAK,
  SUSTAIN_HEIGHT,
} from "../../src/index.ts";
import { GRAPH_CUE } from "../../src/notation/rhythmGraph.ts";

const graphOf = (bars: string) => rhythmGraph(parsePhrase(`\\time 4/4 \\key c \\major ${bars}`));
/** The notes' spans as [start, end] rows. */
const spans = (bars: string) => graphOf(bars).notes.map((note) => [note.start, note.end]);

/**
 * A bar's graph 400 by 50 pixels: 100 pixels a beat, the numbers 8 high in a row 10 high along the bottom, the
 * waveform the 40 above it with its baseline at 20.
 */
const svgOf = (bars: string, playhead: number | null = null) => {
  const graph = graphOf(bars);
  return rhythmGraphSvg(graph, graph.beats * 100, 50, 8, playhead);
};

/** Every element of an SVG of the given class, with its attributes. */
function parts(svg: string, kind: string): Record<string, string>[] {
  return [...svg.matchAll(new RegExp(`<(?:rect|line|circle|path) class="${kind}"([^>]*)/>`, "g"))].map((m) =>
    Object.fromEntries([...m[1].matchAll(/([\w-]+)="([^"]*)"/g)].map((a) => [a[1], a[2]])),
  );
}

/** The beat numbers of an SVG, in order, each with its x, its text and whether it is dark. */
const numbers = (svg: string) =>
  [...svg.matchAll(/<text class="(number|number-now)" x="([^"]*)"[^>]* fill="([^"]*)">(\d+)<\/text>/g)].map((m) => ({
    x: Number(m[2]),
    text: m[4],
    dark: m[1] === "number-now",
    fill: m[3],
  }));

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

test("rhythmGraph gives a dotted note its dotted length", () => {
  assert.deepEqual(spans("c'4. d'8 e'2"), [[0, 1.5], [1.5, 2], [2, 4]]);
  assert.deepEqual(spans("r4. c'8 c'2"), [[1.5, 2], [2, 4]]);
});

test("rhythmGraphSvg draws the grid: a baseline, a tall tick on every beat and a short one on every half beat", () => {
  const svg = svgOf("c'1");
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 400 50" width="400" height="50">/);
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
  const svg = rhythmGraphSvg(graph, graph.beats * 20, 40, 8);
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

test("rhythmGraphSvg draws the grid alone over a rest between notes, the ball crossing it with the playhead", () => {
  assert.ok(bars(svgOf("c'4 r4 c'2")).every((b) => b.beat < 1 - 1e-6 || b.beat >= 2 - 1e-6), "no bar over the rest");
  for (const playhead of [1, 1.25, 1.5, 1.75, 1.99]) {
    const svg = svgOf("c'4 r4 c'2", playhead);
    assert.deepEqual(parts(svg, "lit"), [], `at ${playhead}`);
    const [ball] = parts(svg, "ball");
    assert.equal(Number(ball.cx), Math.round(playhead * 100 * 1000) / 1000, `at ${playhead}`);
    assert.equal(Number(ball.cy), 20, `at ${playhead}`);
  }
  // Either side of the rest a note sounds: lit, and no ball.
  for (const playhead of [0.5, 2.5]) {
    const svg = svgOf("c'4 r4 c'2", playhead);
    assert.deepEqual(parts(svg, "ball"), [], `at ${playhead}`);
    assert.equal(parts(svg, "lit").length, 3, `at ${playhead}`);
  }
});

test("rhythmGraphSvg draws a dotted half from beat 0 with a bump on beats 1 and 2, and nothing after its end", () => {
  const svg = svgOf("c'2. r4");
  for (const held of [1, 2]) {
    assert.ok(tallest(svg, held - 0.1, held + 0.5) > tallest(svg, held - 0.5, held - 0.2), `a bump on beat ${held}`);
  }
  assert.ok(bars(svg).every((b) => b.beat < 3), "no bar past the note's end");
  assert.ok(bars(svg).some((b) => b.beat > 2.9), "bars to the note's end");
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
  // Before a start, even just before it, nothing; nor in the count-in.
  assert.deepEqual(at(-0.5), []);
  assert.deepEqual(parts(svgOf("r4 c'2.", 0.5), "flash"), []);
  assert.deepEqual(parts(svgOf("r4 c'2.", 0.97), "flash"), []);
  assert.deepEqual(parts(svgOf("r4 c'2.", 0.9999), "flash"), []);
  // Just before beat 1: beat 0's flash faded and beat 1's not yet on.
  assert.deepEqual(at(0.99), []);
  // The flash is behind the bars.
  const svg = svgOf("c'4 d'4 e'2", 1);
  assert.ok(svg.indexOf('class="flash"') < svg.indexOf('class="bar"'));
});

test("rhythmGraphSvg numbers each beat in its bar just after its tick, under the waveform, all light with no playhead", () => {
  const svg = svgOf("c'4 d'4 e'4 f'4 | g'4 a'4 b'4 c''4");
  const drawn = numbers(svg);
  assert.deepEqual(drawn.map((d) => d.text), ["1", "2", "3", "4", "1", "2", "3", "4"]);
  drawn.forEach((d, beat) => assert.ok(d.x > beat * 100 && d.x < beat * 100 + 10, `beat ${beat + 1} at its tick`));
  assert.ok(drawn.every((d) => !d.dark && d.fill === "#6b6a65"));
  // Under the waveform: the numbers' baseline in the row below the 40 pixels of waveform.
  for (const [, y] of svg.matchAll(/<text [^>]* y="([^"]*)"/g)) assert.ok(Number(y) > 40 && Number(y) <= 50);
  const waltz = rhythmGraph(parsePhrase("\\time 3/4 \\key c \\major c'4 d'4 e'4 | f'2."));
  assert.deepEqual(numbers(rhythmGraphSvg(waltz, 600, 50, 8)).map((d) => d.text), ["1", "2", "3", "1", "2", "3"]);
});

test("rhythmGraphSvg draws the numbers at the size given, in a row of their own under the waveform, which takes the height above", () => {
  // 14-pixel numbers in a 60-pixel graph: a row a little taller than them along the bottom, the waveform above it.
  const graph = graphOf("c'1");
  const svg = rhythmGraphSvg(graph, 400, 60, 14, 0.5);
  const sizes = [...svg.matchAll(/<text [^>]* font-size="([^"]*)"/g)].map((m) => Number(m[1]));
  assert.deepEqual(sizes, [14, 14, 14, 14]);
  const ys = [...svg.matchAll(/<text [^>]* y="([^"]*)"/g)].map((m) => Number(m[1]));
  const [baseline] = parts(svg, "baseline");
  const above = 2 * Number(baseline.y1);
  // The row is taller than the numbers but not by much, and each number sits wholly inside it, below the waveform.
  const row = 60 - above;
  assert.ok(row > 14 && row < 1.5 * 14, `a row ${row} high`);
  for (const y of ys) assert.ok(y - 14 >= above && y <= 60, `a number's baseline at ${y}`);
  // The waveform's baseline at the middle of the height above the row: its ticks and bars reach no lower than the row.
  assert.equal(Number(baseline.y1), Number(baseline.y2));
  for (const tick of parts(svg, "tick")) assert.ok(Number(tick.y2) <= above && Number(tick.y1) >= 0);
  for (const bar of bars(svg)) assert.ok(bar.y + 2 * bar.reach <= above);
  // Larger numbers take a taller row and leave the waveform less.
  const larger = parts(rhythmGraphSvg(graph, 400, 60, 20), "baseline")[0];
  assert.ok(Number(larger.y1) < Number(baseline.y1));
});

test("rhythmGraphSvg darkens the number of the beat the playhead is in, and only that one", () => {
  const phrase = "c'4 d'4 e'4 f'4 | g'1";
  for (const [playhead, beat] of [[0, 0], [1.5, 1], [4, 4], [7.99, 7]]) {
    const drawn = numbers(svgOf(phrase, playhead));
    assert.deepEqual(drawn.filter((d) => d.dark).map((d) => drawn.indexOf(d)), [beat], `at ${playhead}`);
    assert.equal(drawn[beat].fill, "#1d1f22");
  }
  // At the graph's end, none.
  assert.ok(numbers(svgOf(phrase, 8)).every((d) => !d.dark));
});

test("rhythmGraphSvg at a negative playhead, the count-in, has the ball waiting at the start, nothing lit and no number dark", () => {
  for (const playhead of [-4, -2.5, -0.01]) {
    for (const phrase of ["c'1", "r4 c'2."]) {
      const svg = svgOf(phrase, playhead);
      const [ball] = parts(svg, "ball");
      assert.equal(Number(ball.cx), 0, `${phrase} at ${playhead}`);
      assert.equal(Number(ball.cy), 20);
      assert.deepEqual(parts(svg, "lit"), []);
      assert.deepEqual(parts(svg, "flash"), []);
      assert.ok(numbers(svg).every((d) => !d.dark));
    }
  }
});

// ---- Ties and sixteenths ----------------------------------------------------

test("rhythmGraph graphs a tied note as one, with a bump on each beat held through and no attack or flash at the tie's end", () => {
  assert.deepEqual(spans("c'2~ c'4 d'4"), [[0, 3], [3, 4]]);
  const tied = svgOf("c'2~ c'4 d'4");
  for (const held of [1, 2]) {
    assert.ok(tallest(tied, held - 0.1, held + 0.5) > tallest(tied, held - 0.5, held - 0.2), `a bump on beat ${held}`);
  }
  // At beat 2, where an untied note would start, only a held beat's bump.
  assert.ok(tallest(tied, 2, 2.5) < tallest(svgOf("c'2 c'4 d'4"), 2, 2.5), "no start's peak at the tie's end");
  // Just past it: lit as the note goes on sounding, and no flash.
  const past = svgOf("c'2~ c'4 d'4", 2.05);
  assert.deepEqual(parts(past, "flash"), []);
  assert.equal(parts(past, "lit").length, 3);
  assert.deepEqual(parts(past, "ball"), []);
});

test("rhythmGraph graphs a note tied across the bar line as one, its bump on the next bar's first beat", () => {
  assert.deepEqual(spans("c'2. c'4~ | c'2 d'2"), [[0, 3], [3, 6], [6, 8]]);
  const tied = svgOf("c'2. c'4~ | c'2 d'2");
  for (const held of [4, 5]) {
    assert.ok(tallest(tied, held - 0.1, held + 0.5) > tallest(tied, held - 0.5, held - 0.2), `a bump on beat ${held}`);
  }
  assert.ok(tallest(tied, 4, 4.5) < tallest(svgOf("c'2. c'4 | c'2 d'2"), 4, 4.5), "no downbeat's peak at the tie's end");
  assert.deepEqual(parts(svgOf("c'2. c'4~ | c'2 d'2", 4.05), "flash"), []);
});

test("rhythmGraph gives each sixteenth its own attack and flash, seen apart from the next's", () => {
  const phrase = "c'16 d'16 e'16 f'16 g'4 a'2";
  assert.deepEqual(spans(phrase), [[0, 0.25], [0.25, 0.5], [0.5, 0.75], [0.75, 1], [1, 2], [2, 4]]);
  // At 100 pixels a beat, 25 bars a beat: six or seven to a sixteenth.
  const drawn = bars(svgOf(phrase));
  for (const start of [0.25, 0.5, 0.75]) {
    const first = drawn.findIndex((b) => b.beat >= start - 1e-6);
    assert.ok(drawn[first].reach > drawn[first - 1].reach, `the attack at ${start} taller than the bar before it`);
  }
  for (const start of [0, 0.25, 0.5, 0.75]) {
    const flashes = parts(svgOf(phrase, start + 0.01), "flash").map((f) => Number(f.x));
    assert.ok(flashes.some((x) => Math.abs(x - (start - 0.1) * 100) < 1e-6), `a flash at ${start}`);
  }
});

test("rhythmGraphSvg given the scene's onsets draws each sixteenth's attack and flash under its head", () => {
  const notation = loadNotation(
    JSON.parse(readFileSync(join(import.meta.dirname, "..", "..", "fixtures", "kite-4-369-config.json"), "utf8")),
  );
  const text = "\\time 4/4 \\key c \\major c'16 d'16 e'16 f'16 g'4 a'4 b'4";
  const [line] = phraseScene(notation, parsePhrase(text), Infinity).lines;
  const graph = rhythmGraph(parsePhrase(text));
  // The line at 20 pixels a semitone, as the app scales it.
  const scale = 20;
  const width = line.width * scale;
  const places = line.onsets.map((o) => ({ beat: o.beat, x: o.x * scale }));
  const centres = (svg: string) => [...parts(svg, "bar"), ...parts(svg, "lit")].map((r) => Number(r.x) + Number(r.width) / 2);
  const drawn = centres(rhythmGraphSvg(graph, width, 50, 8, null, places)).sort((a, b) => a - b);
  const pitch = drawn[1] - drawn[0];
  for (const [i, head] of line.heads.slice(0, 4).entries()) {
    // The note's first bar: its attack, within a bar's pitch of its head.
    const first = drawn.find((x) => x >= head.x * scale - 1e-6)!;
    assert.ok(first - head.x * scale < pitch, `sixteenth ${i + 1}'s attack at ${first}, its head at ${head.x * scale}`);
    const at = graph.notes[i].start;
    const flash = parts(rhythmGraphSvg(graph, width, 50, 8, at + 0.01, places), "flash").map((f) => Number(f.x) + Number(f.width) / 2);
    assert.ok(
      flash.some((x) => Math.abs(x - head.x * scale) < pitch * 3),
      `sixteenth ${i + 1}'s flash about its head`,
    );
  }
});

test("rhythmGraphSvg with no places draws even beats, as with none given", () => {
  const graph = graphOf("c'16 d'16 e'16 f'16 g'4 a'2");
  for (const playhead of [null, -0.5, 0.3, 1.5]) {
    assert.equal(rhythmGraphSvg(graph, 400, 50, 8, playhead, undefined), rhythmGraphSvg(graph, 400, 50, 8, playhead));
  }
  // Places at the even beats draw the same graph as none.
  const even = graph.notes.map((n) => ({ beat: n.start, x: n.start * 100 }));
  assert.equal(rhythmGraphSvg(graph, 400, 50, 8, 1.5, even), rhythmGraphSvg(graph, 400, 50, 8, 1.5));
});

/** The cue ticks of an SVG, each as its x, its top and its bottom. */
const cueTicks = (svg: string) => parts(svg, "cue").map((l) => ({ x: Number(l.x1), top: Number(l.y1), bottom: Number(l.y2) }));

/** An SVG with its cue ticks taken out. */
const withoutCues = (svg: string) => svg.replace(/<line class="cue"[^>]*\/>/g, "");

test("rhythmGraphSvg given cues draws one short tick at each cue's beat, at the top of the waveform, in the cue colour", () => {
  const graph = graphOf("c'2 r4 e'4 | g'1");
  const cues = [0, 1, 2.5, 4, 6];
  const svg = rhythmGraphSvg(graph, graph.beats * 100, 50, 8, null, undefined, cues);
  const ticks = cueTicks(svg);
  assert.deepEqual(
    ticks.map((t) => t.x),
    cues.map((c) => c * 100),
  );
  for (const tick of ticks) {
    // The waveform's half-height is 20: a tick from its top, short of the baseline.
    assert.equal(tick.top, 0);
    assert.ok(tick.bottom > 0 && tick.bottom < 10, `a short tick, to ${tick.bottom}`);
  }
  for (const line of parts(svg, "cue")) assert.equal(line.stroke, GRAPH_CUE);
});

test("rhythmGraphSvg draws no cue tick without cues, and cues change nothing else of the drawing", () => {
  const graph = graphOf("c'4 d'8 e'8 r4 f'4");
  for (const playhead of [null, -1, 0.2, 2.5, 3.5]) {
    const plain = rhythmGraphSvg(graph, 400, 50, 8, playhead);
    assert.equal(cueTicks(plain).length, 0);
    assert.equal(rhythmGraphSvg(graph, 400, 50, 8, playhead, undefined, []), plain);
    assert.equal(withoutCues(rhythmGraphSvg(graph, 400, 50, 8, playhead, undefined, [0, 1.5, 3])), plain);
  }
});

test("rhythmGraphSvg draws the cue ticks the same at every playhead, over the grid and under the bars", () => {
  const graph = graphOf("c'2 d'4 e'4");
  const cues = [0.5, 2, 3];
  const at = (playhead: number | null) => cueTicks(rhythmGraphSvg(graph, 400, 50, 8, playhead, undefined, cues));
  for (const playhead of [-2, 0, 0.7, 1.9, 2.1, 3.99, 4]) assert.deepEqual(at(playhead), at(null));
  const svg = rhythmGraphSvg(graph, 400, 50, 8, 1, undefined, cues);
  assert.ok(svg.lastIndexOf('class="tick"') < svg.indexOf('class="cue"'));
  assert.ok(svg.lastIndexOf('class="cue"') < svg.search(/class="(bar|lit)"/));
});

test("rhythmGraphSvg given places draws each cue tick at its beat's place, between places in proportion", () => {
  const notation = loadNotation(
    JSON.parse(readFileSync(join(import.meta.dirname, "..", "..", "fixtures", "kite-4-369-config.json"), "utf8")),
  );
  const text = "\\time 4/4 \\key c \\major c'16 d'16 e'16 f'16 g'4 a'4 b'4";
  const [line] = phraseScene(notation, parsePhrase(text), Infinity).lines;
  const graph = rhythmGraph(parsePhrase(text));
  const scale = 20;
  const places = line.onsets.map((o) => ({ beat: o.beat, x: o.x * scale }));
  // A cue at each onset stands at its place; one halfway between two onsets, halfway between their places.
  const svg = rhythmGraphSvg(graph, line.width * scale, 50, 8, null, places, [...places.map((p) => p.beat), 1.5]);
  const ticks = cueTicks(svg).map((t) => t.x);
  for (const [i, place] of places.entries()) assert.ok(Math.abs(ticks[i] - place.x) < 1e-2, `cue ${i} at ${place.x}`);
  const [one, two] = [places.find((p) => p.beat === 1)!, places.find((p) => p.beat === 2)!];
  assert.ok(Math.abs(ticks.at(-1)! - (one.x + two.x) / 2) < 1e-2);
});
