import { isLandscape, landscapeRegions, TOP_BAR_PIXELS, TRANSPORT_PIXELS, type Region } from '../src/layout/landscape';

const area = (r: Region) => r.width * r.height;
const overlaps = (a: Region, b: Region) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

test('a portrait window is not landscape, a wide one is', () => {
  expect(isLandscape({ width: 360, height: 640 })).toBe(false);
  expect(isLandscape({ width: 640, height: 360 })).toBe(true);
  expect(isLandscape({ width: 800, height: 360 })).toBe(true);
});

test.each([
  [640, 360],
  [800, 360],
])('on %d by %d the regions fill the window and none overlaps another', (width, height) => {
  const regions = landscapeRegions({ width, height });
  const all = Object.values(regions);
  for (const r of all) {
    expect(r.width).toBeGreaterThan(0);
    expect(r.height).toBeGreaterThan(0);
    expect(r.x).toBeGreaterThanOrEqual(0);
    expect(r.y).toBeGreaterThanOrEqual(0);
    expect(r.x + r.width).toBeLessThanOrEqual(width + 1e-9);
    expect(r.y + r.height).toBeLessThanOrEqual(height + 1e-9);
  }
  expect(all.reduce((sum, r) => sum + area(r), 0)).toBeCloseTo(width * height, 6);
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) expect(overlaps(all[i], all[j])).toBe(false);
});

test.each([
  [640, 360],
  [800, 360],
])('on %d by %d the top bar, staff and strip run down the left and the transport down the right edge', (width, height) => {
  const regions = landscapeRegions({ width, height });
  const { topBar, staff, instrument, transport } = regions;
  // No rhythm graph's region since session 115: the staff has its room.
  expect(Object.keys(regions).sort()).toEqual(['instrument', 'staff', 'topBar', 'transport']);
  expect(topBar.y).toBe(0);
  // One line of 40 (session 116): the top line and the chips on it, the toggle's 36 with room round it.
  expect(TOP_BAR_PIXELS).toBe(40);
  expect(topBar.height).toBe(TOP_BAR_PIXELS);
  expect(topBar.y + topBar.height).toBeCloseTo(staff.y);
  expect(staff.y + staff.height).toBeCloseTo(instrument.y);
  expect(instrument.y + instrument.height).toBeCloseTo(height);
  expect(transport).toEqual({ x: width - TRANSPORT_PIXELS, y: 0, width: TRANSPORT_PIXELS, height });
  // The staff has what the top bar and the strip, two fifths of the height, leave.
  expect(instrument.height).toBeCloseTo(0.4 * height);
  expect(staff.height).toBeCloseTo(height - topBar.height - instrument.height);
});
