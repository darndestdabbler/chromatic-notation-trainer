import { fitMeasure, GRAPH_SPACES, STAFF_PIXELS } from '../src/layout/fitMeasure';

const PAD = 16;
/** A measure a little wider than tall, as a bar of the staff draws. */
const ASPECT = 0.6;
/** The title, the player's controls and the fingering picture, as a phone stacks them. */
const ABOVE = 300;

function expectInside(size: { width: number; height: number }, window: { width: number; height: number }) {
  expect(size.width).toBeGreaterThan(0);
  expect(size.width).toBeLessThanOrEqual(window.width - 2 * PAD);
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

test('a phone in portrait fills the measure across the window', () => {
  const window = { width: 390, height: 844 };
  const size = fitMeasure(window, ASPECT, ABOVE, PAD);
  expectInside(size, window);
  expect(size.width).toBeCloseTo(window.width - 2 * PAD);
});

test('a phone in landscape fits the measure in the height left below the content', () => {
  const window = { width: 844, height: 390 };
  const size = fitMeasure(window, ASPECT, ABOVE, PAD);
  expectInside(size, window);
  expect(size.height).toBeCloseTo(window.height - ABOVE - 2 * PAD);
});

test("the rhythm graph is compressed from session 33's two staff spaces, and the room it frees goes to the staff", () => {
  expect(GRAPH_SPACES).toBeGreaterThan(0);
  expect(GRAPH_SPACES).toBeLessThan(2);
  // A staff six spaces tall and ten wide, fitted with the graph under it as the home screen fits it: in landscape,
  // held by the height left, so the staff's share of that height is what the graph does not take.
  const STAFF = 6;
  const WIDE = 10;
  const window = { width: 844, height: 390 };
  const staffHeight = (graph: number) => {
    const size = fitMeasure(window, (STAFF + graph) / WIDE, ABOVE, PAD);
    return (size.height * STAFF) / (STAFF + graph);
  };
  expect(staffHeight(GRAPH_SPACES)).toBeGreaterThan(staffHeight(2));
});

test('a window with no room left draws nothing rather than a negative size', () => {
  expect(fitMeasure({ width: 400, height: 200 }, ASPECT, ABOVE, PAD)).toEqual({ width: 0, height: 0 });
});
