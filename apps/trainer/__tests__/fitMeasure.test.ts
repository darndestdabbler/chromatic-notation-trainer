import {
  BAR_SEMITONES,
  fittedSemitonePixels,
  landscapeSemitonePixels,
  ONE_STAFF_SEMITONES,
  PLAY_AREA_LEAST,
  PLAY_AREA_MOST,
  playArea,
  scoreRoom,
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

test("the tallest place is a song's two staves, with no rhythm graph's room under them since session 115", () => {
  expect(TALLEST_SEMITONES).toBe(86);
});

test("on a 360 by 640 phone a semitone is drawn so series 4's bar spans 70% of the column's inner width", () => {
  const phone = { width: 360, height: 640 };
  const semitone = semitonePixels(phone, PAD);
  expect(semitone * BAR_SEMITONES).toBeCloseTo(STAFF_SHARE * (phone.width - 2 * PAD));
  // About 11 pixels a staff space on a 3-6-9 staff, as session 38 drew it.
  expect(staffSpacePixels(phone, 3, PAD)).toBeCloseTo(11, 0);
  // The tallest place's drawing fits the window's height.
  expect(semitone * TALLEST_SEMITONES).toBeLessThanOrEqual(phone.height - 2 * PAD);
});

test('on a desktop window the column binds: the scale is the 480-pixel column’s, the tallest place fitting its height', () => {
  const desktop = { width: 480, height: 900 };
  const semitone = semitonePixels(desktop, PAD);
  expect(semitone * BAR_SEMITONES).toBeCloseTo(STAFF_SHARE * (480 - 2 * PAD));
  expect(semitone).toBeGreaterThan(semitonePixels({ width: 360, height: 640 }, PAD));
  expect(semitone * TALLEST_SEMITONES).toBeLessThanOrEqual(desktop.height - 2 * PAD);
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
  expect(semitonePixels(landscape, PAD) * TALLEST_SEMITONES).toBeCloseTo(390 - 2 * PAD);
  expect(semitonePixels(landscape, PAD)).toBeLessThan(semitonePixels({ width: 480, height: 900 }, PAD));
  // A column wider than the screen's is held to the staff cap, whatever the window's height.
  expect(semitonePixels({ width: 4000, height: 4000 }, PAD)).toBeCloseTo((2 * STAFF_PIXELS) / TALLEST_SEMITONES);
  expect(semitonePixels({ width: 8000, height: 8000 }, PAD)).toBe(semitonePixels({ width: 4000, height: 4000 }, PAD));
});

test('a window with no room left draws at no scale rather than a negative one', () => {
  expect(semitonePixels({ width: 20, height: 640 }, PAD)).toBe(0);
  expect(semitonePixels({ width: 360, height: 30 }, PAD)).toBe(0);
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

test("the score's room runs from the line above it to the instrument, its centre midway between them, stopped and playing", () => {
  // Stopped on a 640-high phone: the top line and the chips line (96) above, Touch's NoteComb and the transport below.
  const stopped = scoreRoom(640, 96, 300);
  expect(stopped).toEqual({ top: 96, height: 244, centre: 218 });
  expect(stopped.centre - 96).toBeCloseTo(640 - 300 - stopped.centre);
  // Playing: presentation mode's one top line (48) above, the instrument alone below.
  const playing = scoreRoom(640, 48, 232);
  expect(playing).toEqual({ top: 48, height: 360, centre: 228 });
  expect(playing.centre - 48).toBeCloseTo(640 - 232 - playing.centre);
  // The rest filling the screen leaves no room, centred on the line above rather than a negative height.
  expect(scoreRoom(300, 96, 300)).toEqual({ top: 96, height: 0, centre: 96 });
});

test("the Play Area's margin is at most 100 and at least 20, as session 125's form chose", () => {
  expect(PLAY_AREA_MOST).toBe(100);
  expect(PLAY_AREA_LEAST).toBe(20);
});

test('on a tall screen the Play Area keeps its most margin, the block centred in its room', () => {
  // Presentation mode on a 640-high phone with the piano: room 592, a score of 180 and a keyboard of 70.
  const area = playArea(592, 180, 70);
  expect(area.margin).toBe(PLAY_AREA_MOST);
  expect(area.block).toBe(350);
  expect(area.top).toBe(121);
  expect(area.top).toBe(592 - area.top - area.block);
});

test('on a short screen the margin shrinks until the block fits, the block filling its room', () => {
  // Touch's NoteComb (296 with its instruction's line) under a score of 180 in rooms of 512 and 540.
  expect(playArea(512, 180, 296)).toEqual({ margin: 36, block: 512, top: 0 });
  expect(playArea(540, 180, 296)).toEqual({ margin: 64, block: 540, top: 0 });
  // A room just short of the most margin.
  expect(playArea(575, 180, 296).margin).toBe(99);
});

test('the margin is never under the least: a block taller than its room starts at its top, the rest to scroll', () => {
  const area = playArea(432, 180, 296);
  expect(area.margin).toBe(PLAY_AREA_LEAST);
  expect(area.block).toBe(496);
  expect(area.top).toBe(0);
  // No room at all.
  expect(playArea(0, 180, 296)).toEqual({ margin: PLAY_AREA_LEAST, block: 496, top: 0 });
});
