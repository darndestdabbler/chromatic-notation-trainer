import {
  BAR_SEMITONES,
  BEAT_NUMBER_PIXELS,
  fittedSemitonePixels,
  GRAPH_SPACES,
  landscapeSemitonePixels,
  NUMBERS_ROW_PIXELS,
  ONE_STAFF_SEMITONES,
  semitonePixels,
  STAFF_PIXELS,
  STAFF_SHARE,
  staffSpacePixels,
  TALLEST_SEMITONES,
  TWO_BAR_SHARE,
} from '../src/layout/fitMeasure';
import { landscapeRegions } from '../src/layout/landscape';

const PAD = 16;

test('the staff cap is larger than the 320 pixels it was before session 34', () => {
  expect(STAFF_PIXELS).toBeGreaterThan(320);
});

test("a bar takes 70% of the column's inner width, two bars more and less than the whole", () => {
  expect(STAFF_SHARE).toBe(0.7);
  expect(TWO_BAR_SHARE).toBeGreaterThan(STAFF_SHARE);
  expect(TWO_BAR_SHARE).toBeLessThan(1);
});

test('the rhythm graph is 2½ staff spaces of waveform over a row of 14-pixel beat numbers', () => {
  expect(GRAPH_SPACES).toBe(2.5);
  expect(BEAT_NUMBER_PIXELS).toBe(14);
  // The numbers' row a little taller than the numbers.
  expect(NUMBERS_ROW_PIXELS).toBeGreaterThan(14);
  expect(NUMBERS_ROW_PIXELS).toBeLessThan(1.5 * 14);
  // On a 360 by 640 phone a 3-6-9 staff is about 11 pixels a space, and the graph under it 40 to 50 pixels high.
  const space = staffSpacePixels({ width: 360, height: 640 }, 3, PAD);
  const graph = GRAPH_SPACES * space + NUMBERS_ROW_PIXELS;
  expect(graph).toBeGreaterThan(40);
  expect(graph).toBeLessThan(50);
});

test("on a 360 by 640 phone a semitone is drawn so series 4's bar spans 70% of the column's inner width", () => {
  const phone = { width: 360, height: 640 };
  const semitone = semitonePixels(phone, PAD);
  expect(semitone * BAR_SEMITONES).toBeCloseTo(STAFF_SHARE * (phone.width - 2 * PAD));
  // About 11 pixels a staff space on a 3-6-9 staff, as session 38 drew it.
  expect(staffSpacePixels(phone, 3, PAD)).toBeCloseTo(11, 0);
  // The tallest place's drawing, its graph's numbers' row too, fits the window's height.
  expect(semitone * TALLEST_SEMITONES + NUMBERS_ROW_PIXELS).toBeLessThanOrEqual(phone.height - 2 * PAD);
});

test('on a desktop window the column binds: the scale is the 480-pixel column’s, the tallest place fitting its height', () => {
  const desktop = { width: 480, height: 900 };
  const semitone = semitonePixels(desktop, PAD);
  expect(semitone * BAR_SEMITONES).toBeCloseTo(STAFF_SHARE * (480 - 2 * PAD));
  expect(semitone).toBeGreaterThan(semitonePixels({ width: 360, height: 640 }, PAD));
  expect(semitone * TALLEST_SEMITONES + NUMBERS_ROW_PIXELS).toBeLessThanOrEqual(desktop.height - 2 * PAD);
  // Each of the tallest place's two staves no taller than the staff cap.
  expect((semitone * TALLEST_SEMITONES) / 2).toBeLessThanOrEqual(STAFF_PIXELS);
});

test('a semitone is one height whatever the notation: a staff space is the semitone times its semitones', () => {
  for (const window of [{ width: 360, height: 640 }, { width: 480, height: 900 }]) {
    const semitone = semitonePixels(window, PAD);
    // 3-5-7-9, 3-6-9 and 4-8: two, three and four semitones a staff space.
    for (const space of [2, 3, 4]) expect(staffSpacePixels(window, space, PAD)).toBeCloseTo(semitone * space);
    // An octave as tall in every configuration.
    expect(12 * (staffSpacePixels(window, 2, PAD) / 2)).toBeCloseTo(12 * (staffSpacePixels(window, 4, PAD) / 4));
  }
});

test('the scale grows with the window up to its cap: the width, then the height, then the staff cap binds', () => {
  const sizes = [240, 300, 360, 420, 480].map((width) => semitonePixels({ width, height: 2000 }, PAD));
  for (let i = 1; i < sizes.length; i++) expect(sizes[i]).toBeGreaterThan(sizes[i - 1]);
  // A short window (a phone in landscape) holds the tallest place to its height, however wide the column.
  const landscape = { width: 480, height: 390 };
  expect(semitonePixels(landscape, PAD) * TALLEST_SEMITONES).toBeCloseTo(390 - 2 * PAD - NUMBERS_ROW_PIXELS);
  expect(semitonePixels(landscape, PAD)).toBeLessThan(semitonePixels({ width: 480, height: 900 }, PAD));
  // A column wider than the screen's is held to the staff cap, whatever the window's height.
  expect(semitonePixels({ width: 4000, height: 4000 }, PAD)).toBeCloseTo((2 * STAFF_PIXELS) / TALLEST_SEMITONES);
  expect(semitonePixels({ width: 8000, height: 8000 }, PAD)).toBe(semitonePixels({ width: 4000, height: 4000 }, PAD));
});

test('a window with no room left draws at no scale rather than a negative one', () => {
  expect(semitonePixels({ width: 20, height: 640 }, PAD)).toBe(0);
  expect(semitonePixels({ width: 360, height: 40 }, PAD)).toBe(0);
});

test('on a 640 by 360 phone the landscape staff region draws a semitone larger than the 360 by 640 portrait screen', () => {
  const { staff } = landscapeRegions({ width: 640, height: 360 });
  expect(landscapeSemitonePixels(staff, PAD)).toBeGreaterThan(semitonePixels({ width: 360, height: 640 }, PAD));
});

test("the landscape scale fits series 4's bar to its share of the staff region's width and the tallest one-staff place to its height", () => {
  for (const window of [{ width: 640, height: 360 }, { width: 800, height: 360 }]) {
    const { staff } = landscapeRegions(window);
    const semitone = landscapeSemitonePixels(staff, PAD);
    expect(semitone * BAR_SEMITONES).toBeLessThanOrEqual(STAFF_SHARE * (staff.width - 2 * PAD) + 1e-9);
    expect(semitone * ONE_STAFF_SEMITONES).toBeLessThanOrEqual(staff.height + 1e-9);
    // On a phone the region's height binds.
    expect(semitone * ONE_STAFF_SEMITONES).toBeCloseTo(staff.height);
  }
  // A narrow, tall region is held by its width.
  const narrow = { width: 200, height: 400 };
  expect(landscapeSemitonePixels(narrow, PAD) * BAR_SEMITONES).toBeCloseTo(STAFF_SHARE * (200 - 2 * PAD));
});

test('the landscape scale grows with the staff region up to the staff cap, and a region with no room draws at no scale', () => {
  const sizes = [100, 140, 180, 220].map((height) => landscapeSemitonePixels({ width: 2000, height }, PAD));
  for (let i = 1; i < sizes.length; i++) expect(sizes[i]).toBeGreaterThan(sizes[i - 1]);
  const cap = (2 * STAFF_PIXELS) / TALLEST_SEMITONES;
  expect(landscapeSemitonePixels({ width: 8000, height: 8000 }, PAD)).toBeCloseTo(cap);
  expect(landscapeSemitonePixels({ width: 20, height: 200 }, PAD)).toBe(0);
  expect(landscapeSemitonePixels({ width: 600, height: 0 }, PAD)).toBe(0);
});

test('stopped in portrait a staff is drawn at semitonePixels where it fits the room left, and smaller, filling it, where it would not', () => {
  const phone = { width: 360, height: 640 };
  const room = 150;
  expect(fittedSemitonePixels(phone, PAD, room, 30)).toBe(semitonePixels(phone, PAD));
  const tall = fittedSemitonePixels(phone, PAD, room, 50);
  expect(tall).toBeLessThan(semitonePixels(phone, PAD));
  expect(50 * tall).toBeCloseTo(room, 9);
  // No room left draws at no scale rather than a negative one.
  expect(fittedSemitonePixels(phone, PAD, -10, 30)).toBe(0);
});
