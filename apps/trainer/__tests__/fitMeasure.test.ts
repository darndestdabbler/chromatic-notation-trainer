import {
  BEAT_NUMBER_PIXELS,
  fitMeasure,
  GRAPH_SPACES,
  NUMBERS_ROW_PIXELS,
  STAFF_PIXELS,
  STAFF_SHARE,
  TWO_BAR_SHARE,
} from '../src/layout/fitMeasure';

const PAD = 16;
/** A measure a little wider than tall, as a bar of the staff draws. */
const ASPECT = 0.6;
/** The title, the player's controls and the fingering picture, as a phone stacks them. */
const ABOVE = 300;

function expectInside(size: { width: number; height: number }, window: { width: number; height: number }) {
  expect(size.width).toBeGreaterThan(0);
  expect(size.width).toBeLessThanOrEqual(0.7 * (window.width - 2 * PAD));
  expect(size.height).toBeLessThanOrEqual(window.height - ABOVE - 2 * PAD);
  expect(size.height).toBeLessThanOrEqual(STAFF_PIXELS);
  expect(size.height).toBeCloseTo(size.width * ASPECT);
}

test('a wide desktop window draws the measure at the staff cap', () => {
  const window = { width: 1600, height: 900 };
  const size = fitMeasure(window, ASPECT, ABOVE, PAD);
  expectInside(size, window);
  expect(size.height).toBeCloseTo(STAFF_PIXELS);
});

test('the staff cap is larger than the 320 pixels it was before session 34', () => {
  expect(STAFF_PIXELS).toBeGreaterThan(320);
  const size = fitMeasure({ width: 1600, height: 1000 }, ASPECT, ABOVE, PAD);
  expect(size.height).toBeGreaterThan(320);
});

test("a phone in portrait draws the measure across 70% of the column's inner width", () => {
  expect(STAFF_SHARE).toBe(0.7);
  for (const window of [{ width: 360, height: 640 }, { width: 390, height: 844 }]) {
    const size = fitMeasure(window, ASPECT, 200, PAD);
    expect(size.width).toBeCloseTo(0.7 * (window.width - 2 * PAD));
    expect(size.height).toBeCloseTo(size.width * ASPECT);
  }
});

test("a wide window holds the measure at 70% of the column's inner width, no taller than the staff cap", () => {
  // The home screen's column is 480 pixels at most: on a wide, tall window the measure is 70% of its inner width.
  const window = { width: 480, height: 2000 };
  const size = fitMeasure(window, ASPECT, ABOVE, PAD);
  expect(size.width).toBeCloseTo(0.7 * (480 - 2 * PAD));
  expect(size.height).toBeLessThanOrEqual(STAFF_PIXELS);
  // A short measure on a tall window is held at the cap's height, never taller.
  expect(fitMeasure(window, 2, ABOVE, PAD).height).toBeCloseTo(STAFF_PIXELS);
});

test('a phone in landscape fits the measure in the height left below the content', () => {
  const window = { width: 844, height: 390 };
  const size = fitMeasure(window, ASPECT, ABOVE, PAD);
  expectInside(size, window);
  expect(size.height).toBeCloseTo(window.height - ABOVE - 2 * PAD);
});

test('the rhythm graph is 2½ staff spaces of waveform over a row of 14-pixel beat numbers', () => {
  expect(GRAPH_SPACES).toBe(2.5);
  expect(BEAT_NUMBER_PIXELS).toBe(14);
  // The numbers' row a little taller than the numbers.
  expect(NUMBERS_ROW_PIXELS).toBeGreaterThan(14);
  expect(NUMBERS_ROW_PIXELS).toBeLessThan(1.5 * 14);
  // A staff 20 spaces high and 21 wide, fitted with the waveform
  // under it and the numbers' row left as content around it, as the home screen fits it: on a 360 by 640 phone the
  // staff spans 70% of the column's 328 inner pixels, about 11 a space, and the waveform 2½ of them.
  const SPACES_HIGH = 20;
  const SPACES_WIDE = 21;
  const size = fitMeasure({ width: 360, height: 640 }, (SPACES_HIGH + GRAPH_SPACES) / SPACES_WIDE, 150 + NUMBERS_ROW_PIXELS, PAD);
  const space = size.width / SPACES_WIDE;
  expect(space).toBeCloseTo(11, 0);
  const graph = GRAPH_SPACES * space + NUMBERS_ROW_PIXELS;
  expect(graph).toBeGreaterThan(40);
  expect(graph).toBeLessThan(50);
});

test('a window with no room left draws nothing rather than a negative size', () => {
  expect(fitMeasure({ width: 400, height: 200 }, ASPECT, ABOVE, PAD)).toEqual({ width: 0, height: 0 });
});

test("a song's two staves, their aspects summed, fitted at the two-bar share: the share's width where it binds, held to the height left where that binds", () => {
  // The part with its graph and the app's voice over it, each a little wider than tall.
  const both = ASPECT + 0.45;
  const phone = { width: 360, height: 640 };
  const wide = fitMeasure(phone, both, 150, PAD, TWO_BAR_SHARE);
  expect(wide.width).toBeCloseTo(TWO_BAR_SHARE * (phone.width - 2 * PAD));
  expect(wide.height).toBeCloseTo(wide.width * both);
  // With more of the screen taken above and below, the two staves' height binds: neither is cut.
  const tight = fitMeasure(phone, both, 400, PAD, TWO_BAR_SHARE);
  expect(tight.height).toBeCloseTo(phone.height - 400 - 2 * PAD);
  expect(tight.width).toBeCloseTo(tight.height / both);
  expect(tight.width).toBeLessThan(wide.width);
});

test("a two-bar group's larger share draws it wider where the width binds; the default share is unchanged", () => {
  expect(TWO_BAR_SHARE).toBeGreaterThan(STAFF_SHARE);
  expect(TWO_BAR_SHARE).toBeLessThan(1);
  const window = { width: 360, height: 640 };
  const one = fitMeasure(window, ASPECT, 200, PAD);
  expect(fitMeasure(window, ASPECT, 200, PAD, STAFF_SHARE)).toEqual(one);
  const two = fitMeasure(window, ASPECT, 200, PAD, TWO_BAR_SHARE);
  expect(two.width).toBeCloseTo(TWO_BAR_SHARE * (window.width - 2 * PAD));
  expect(two.width).toBeGreaterThan(one.width);
  expect(two.height).toBeCloseTo(two.width * ASPECT);
  // Where the height binds, the share changes nothing.
  const landscape = { width: 844, height: 390 };
  expect(fitMeasure(landscape, ASPECT, ABOVE, PAD, TWO_BAR_SHARE)).toEqual(fitMeasure(landscape, ASPECT, ABOVE, PAD));
});
