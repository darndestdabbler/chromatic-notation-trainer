import { generateExercise, parsePhrase, phraseScene, type PhraseLine, type Rhythm } from '@cnt/core';

import { centreBar } from '../src/layout/centreBar';
import { BUNDLED_PACKS } from '../src/pack/packStore';

/** The bundled Kite pack. */
const kite = BUNDLED_PACKS.find((p) => p.manifest.id === 'kite-4-369')!;

/**
 * The first bar of the chromatic sequence (V3's series 1) on the Kite staff, a bar a line: four
 * quarters' heads, or eight eighths', beamed in pairs.
 */
const bar = (rhythm: Rhythm = 'quarter'): PhraseLine => {
  const notesPerMeasure = rhythm === 'eighth' ? 8 : 4;
  const params = { notesPerMeasure, rhythm, pitchDomain: 'chromatic', sequenceType: 'chromatic', rhythmType: 'uniform' } as const;
  return phraseScene(kite.notation, generateExercise(params, 5, { lowest: 60, highest: 84 }), 0).lines[0];
};

const span = (line: PhraseLine) => {
  const xs = line.heads.map((head) => head.x);
  return { first: Math.min(...xs), last: Math.max(...xs) };
};

test('with no lead the heads sit centred between the bar start and the bar line', () => {
  const line = bar();
  const { first, last } = span(line);
  expect(first).not.toBeCloseTo(line.width - last); // phraseScene leaves more room after the last head
  const centred = centreBar(line, 0);
  const moved = span(centred);
  expect(moved.first).toBeCloseTo(centred.width - moved.last);
});

test('with a lead the heads sit centred in the room to its right', () => {
  const lead = 10;
  const centred = centreBar(bar(), lead);
  const { first, last } = span(centred);
  expect(first - lead).toBeCloseTo(centred.width - last);
  expect(first).toBeGreaterThan(lead);
});

test('the heads keep their spacing, the beams move with their heads, and the staff stays put', () => {
  const line = bar('eighth');
  const centred = centreBar(line, 10);
  const shift = centred.heads[0].x - line.heads[0].x;
  expect(shift).not.toBe(0);
  centred.heads.forEach((head, i) => {
    expect(head.x - line.heads[i].x).toBeCloseTo(shift);
    expect(head.y).toBe(line.heads[i].y);
  });
  expect(line.beams.length).toBeGreaterThan(0);
  centred.beams.forEach((beam, i) => {
    expect(beam.x1 - line.beams[i].x1).toBeCloseTo(shift);
    expect(beam.x2 - line.beams[i].x2).toBeCloseTo(shift);
    expect([beam.y1, beam.y2]).toEqual([line.beams[i].y1, line.beams[i].y2]);
  });
  expect(centred.width).toBe(line.width);
  expect(centred.barLines).toEqual(line.barLines);
  expect(centred.staffLines).toEqual(line.staffLines);
});

/** A line of the phrase's bars on the Kite staff, one line. */
const line = (text: string): PhraseLine => phraseScene(kite.notation, parsePhrase(text), Infinity).lines[0];

/** Each bar's heads' x, in the line's bar order. */
const barsOf = (laid: PhraseLine) => laid.barLines.map((_, i) => laid.heads.filter((head) => head.bar === i).map((head) => head.x));

test("a two-bar line keeps every head between its own bar lines, each bar's heads centred in it", () => {
  // Series 14's bars 3–4: four quarters, then a whole note, which one shift for the line pushed past bar 1's bar line.
  const laid = line("c'4 d'4 e'4 f'4 | g'1");
  const centred = centreBar(laid, 0);
  expect(centred.barLines).toEqual(laid.barLines);
  expect(centred.width).toBe(laid.width);
  const [bar1, bar2] = barsOf(centred);
  const [line1, line2] = centred.barLines;
  bar1.forEach((x) => {
    expect(x).toBeGreaterThan(0);
    expect(x).toBeLessThan(line1);
  });
  bar2.forEach((x) => {
    expect(x).toBeGreaterThan(line1);
    expect(x).toBeLessThan(line2);
  });
  expect(Math.min(...bar1) - 0).toBeCloseTo(line1 - Math.max(...bar1));
  expect(Math.min(...bar2) - line1).toBeCloseTo(line2 - Math.max(...bar2));
});

test("centring moves each bar's onsets with that bar's heads, so a note's onset stays at its first head", () => {
  const laid = line("c'16 d'16 e'16 f'16 g'4 a'2 | b'4 r4 c''2");
  const centred = centreBar(laid, 0);
  const shifts = barsOf(centred).map((xs, i) => xs[0] - barsOf(laid)[i][0]);
  expect(shifts[0]).not.toBeCloseTo(shifts[1]);
  expect(centred.onsets.map((o) => o.beat)).toEqual(laid.onsets.map((o) => o.beat));
  centred.onsets.forEach((onset, i) => expect(onset.x - laid.onsets[i].x).toBeCloseTo(shifts[onset.bar]));
  // Each pitched note's onset at its first head.
  const pitched = centred.onsets.filter((_, i) => i !== 7);
  const firsts = centred.heads.filter((head, i, all) => all.findIndex((h) => h.bar === head.bar && h.note === head.note) === i);
  pitched.forEach((onset, i) => expect(onset.x).toBeCloseTo(firsts[i].x));
});

test("centring moves a bar's rests and their dots with its heads, each rest's onset staying at the rest", () => {
  const laid = line("c'4 r4 c'2 | c'4 r4. c'8 c'4");
  const centred = centreBar(laid, 0);
  const shifts = barsOf(centred).map((xs, i) => xs[0] - barsOf(laid)[i][0]);
  centred.rests.forEach((rest, i) => {
    expect(rest.x - laid.rests[i].x).toBeCloseTo(shifts[rest.bar]);
    if (rest.dot) expect(rest.dot.x - laid.rests[i].dot!.x).toBeCloseTo(shifts[rest.bar]);
  });
  expect(centred.rests[1].dot).toBeDefined();
  const restOnsets = [centred.onsets[1], centred.onsets[4]];
  restOnsets.forEach((onset, i) => expect(onset.x).toBeCloseTo(centred.rests[i].x));
});

test('a bar ending in rests is centred on its heads and rests together, every one between its bar lines', () => {
  const laid = line("c'4 r4 r4 r4 | r4 r4 r4 c'4");
  const centred = centreBar(laid, 0);
  const [line1, line2] = centred.barLines;
  const bar1 = [...centred.heads, ...centred.rests].filter((drawn) => drawn.bar === 0).map((drawn) => drawn.x);
  const bar2 = [...centred.heads, ...centred.rests].filter((drawn) => drawn.bar === 1).map((drawn) => drawn.x);
  bar1.forEach((x) => expect(x).toBeGreaterThan(0));
  bar1.forEach((x) => expect(x).toBeLessThan(line1));
  bar2.forEach((x) => expect(x).toBeGreaterThan(line1));
  bar2.forEach((x) => expect(x).toBeLessThan(line2));
  expect(Math.min(...bar1)).toBeCloseTo(line1 - Math.max(...bar1));
  expect(Math.min(...bar2) - line1).toBeCloseTo(line2 - Math.max(...bar2));
});

test("a two-bar line's beams move with their own bar's heads", () => {
  const laid = line("c'8 d'8 e'8 f'8 g'8 a'8 b'8 c''8 | d''1");
  const centred = centreBar(laid, 0);
  const shifts = barsOf(centred).map((xs, i) => xs[0] - barsOf(laid)[i][0]);
  expect(shifts[0]).not.toBeCloseTo(shifts[1]);
  expect(laid.beams.length).toBe(4);
  centred.beams.forEach((beam, i) => {
    expect(beam.x1 - laid.beams[i].x1).toBeCloseTo(shifts[0]);
    expect(beam.x2 - laid.beams[i].x2).toBeCloseTo(shifts[0]);
  });
});
