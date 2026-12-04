import { METRONOME_OFF, METRONOME_ON, METRONOME_PATH, METRONOME_VIEW_BOX, metronomeSvg } from '../src/icons/metronome';

// The app's types carry no Node: the test reads the mockup through Jest's require.
declare const __dirname: string;
const { readFileSync } = require('fs') as { readFileSync: (path: string, encoding: 'utf8') => string };

/** The operator's drawing, as Inkscape saved it. */
const mockup = readFileSync(`${__dirname}/../../../docs/planning/mockups/metronome-icon.svg`, 'utf8');

/** Points along a path's d, in absolute coordinates: its ends and lines' corners, and each curve finely sampled. */
function points(d: string): [number, number][] {
  const tokens = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/g)!;
  const out: [number, number][] = [];
  let i = 0;
  let command = '';
  let [x, y, startX, startY] = [0, 0, 0, 0];
  const take = () => Number(tokens[i++]);
  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i])) command = tokens[i++];
    expect(command).toMatch(/^[mlhvcz]$/); // the path is relative throughout
    if (command === 'm' || command === 'l') {
      x += take();
      y += take();
      if (command === 'm') [startX, startY, command] = [x, y, 'l'];
    } else if (command === 'h') x += take();
    else if (command === 'v') y += take();
    else if (command === 'c') {
      const c = [take(), take(), take(), take(), take(), take()];
      // The cubic's points, its control points' offsets from the current point weighted (the start's offset is 0).
      for (let t = 0; t < 1; t += 0.01) {
        const [b, e] = [3 * (1 - t) ** 2 * t, 3 * (1 - t) * t ** 2];
        out.push([x + b * c[0] + e * c[2] + t ** 3 * c[4], y + b * c[1] + e * c[3] + t ** 3 * c[5]]);
      }
      x += c[4];
      y += c[5];
    } else [x, y] = [startX, startY];
    out.push([x, y]);
  }
  return out;
}

test("the icon is the operator's path, as drawn", () => {
  expect(mockup).toContain(`d="${METRONOME_PATH}"`);
});

test("the icon carries none of Inkscape's metadata, millimetre size or layer offset", () => {
  for (const svg of [metronomeSvg(true), metronomeSvg(false)]) {
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="[^"]+">.*<\/svg>$/);
    // Nor a size of its own: it is drawn at the size it is given.
    expect(svg).not.toMatch(/inkscape|sodipodi|mm"|translate|\swidth="|\sheight="/);
  }
});

test('the viewBox is fitted to the drawing: every point of the path inside it, and the drawing reaching its edges', () => {
  const [left, top, width, height] = METRONOME_VIEW_BOX.split(' ').map(Number);
  const drawn = points(METRONOME_PATH);
  const xs = drawn.map(([x]) => x);
  const ys = drawn.map(([, y]) => y);
  expect(Math.min(...xs)).toBeGreaterThanOrEqual(left - 0.01);
  expect(Math.max(...xs)).toBeLessThanOrEqual(left + width + 0.01);
  expect(Math.min(...ys)).toBeGreaterThanOrEqual(top - 0.01);
  expect(Math.max(...ys)).toBeLessThanOrEqual(top + height + 0.01);
  // Within a unit of every edge: no margin to shrink the icon by.
  expect(Math.min(...xs)).toBeLessThan(left + 1);
  expect(Math.max(...xs)).toBeGreaterThan(left + width - 1);
  expect(Math.min(...ys)).toBeLessThan(top + 1);
  expect(Math.max(...ys)).toBeGreaterThan(top + height - 1);
});

test('metronomeSvg draws the icon dark while on, and light grey with a slash through it while off', () => {
  const on = metronomeSvg(true);
  expect(on).toContain(`fill="${METRONOME_ON}"`);
  expect(on).not.toContain('class="slash"');
  const off = metronomeSvg(false);
  expect(off).toContain(`fill="${METRONOME_OFF}"`);
  expect(off).not.toContain(METRONOME_ON);
  // A grey slash over a white edge, corner to corner, inside the box.
  const slashes = [...off.matchAll(/<line class="slash" x1="([^"]+)" y1="([^"]+)" x2="([^"]+)" y2="([^"]+)" stroke="([^"]+)"/g)];
  expect(slashes.map((m) => m[5])).toEqual(['#ffffff', METRONOME_OFF]);
  const [left, top, width, height] = METRONOME_VIEW_BOX.split(' ').map(Number);
  for (const [, x1, y1, x2, y2] of slashes) {
    expect(Number(x1)).toBeGreaterThan(left);
    expect(Number(y1)).toBeGreaterThan(top);
    expect(Number(x2)).toBeLessThan(left + width);
    expect(Number(y2)).toBeLessThan(top + height);
    expect(Number(x2) - Number(x1)).toBeGreaterThan(width / 2);
    expect(Number(y2) - Number(y1)).toBeGreaterThan(height / 2);
  }
  // Light grey: lighter than the dark of on.
  const lightness = (hex: string) => parseInt(hex.slice(1, 3), 16) + parseInt(hex.slice(3, 5), 16) + parseInt(hex.slice(5, 7), 16);
  expect(lightness(METRONOME_OFF)).toBeGreaterThan(3 * 160);
  expect(lightness(METRONOME_ON)).toBeLessThan(3 * 60);
});
