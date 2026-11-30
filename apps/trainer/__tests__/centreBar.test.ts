import { generateExercise, phraseScene, type PhraseLine, type Rhythm } from '@cnt/core';

import { centreBar } from '../src/layout/centreBar';
import { BUNDLED_PACKS } from '../src/pack/packStore';

/** The bundled Kite pack. */
const [kite] = BUNDLED_PACKS;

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
