import { phraseScene, roundExercise, type PhraseLine } from '@cnt/core';

import { centreBar } from '../src/layout/centreBar';
import { BUNDLED_PACK } from '../src/pack/packStore';

/**
 * The first bar of a series 1 round on the Kite staff, a bar a line: the quarter round's four
 * heads, or the eighth round's eight, beamed in pairs.
 */
const bar = (round = 'quarter'): PhraseLine =>
  phraseScene(BUNDLED_PACK.notation, roundExercise(1, round, 5, { lowest: 60, highest: 84 }), 0).lines[0];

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
