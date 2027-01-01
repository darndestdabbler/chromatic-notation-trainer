import { APP_ICON_COLOUR, APP_ICON_PATHS, APP_ICON_VIEW_BOX, appIconSvg } from '../src/icons/appIcon';

test("the icon is the operator's two paths, each with its transform: the stems and kites, then the mortarboard", () => {
  expect(APP_ICON_PATHS).toHaveLength(2);
  for (const { d, transform } of APP_ICON_PATHS) {
    expect(d).toMatch(/^M [-\d.]+ [-\d.]+ /);
    expect(d.trimEnd()).toMatch(/z$/);
    expect(transform).toMatch(/^matrix\((-?[\d.]+,){5}-?[\d.]+\)$/);
  }
  // The stems' path is two closed shapes, a stem and its kite each; the mortarboard three, the beam cut out between them.
  expect(APP_ICON_PATHS[0].d.match(/M /g)).toHaveLength(2);
  expect(APP_ICON_PATHS[1].d.match(/M /g)).toHaveLength(3);
});

test('the viewBox is the 175 by 175 page in the paths\' coordinates, the layer\'s translate taken into it', () => {
  const [left, top, width, height] = APP_ICON_VIEW_BOX.split(' ').map(Number);
  expect([left, top]).toEqual([28.04918433174119, 49.67626217884498]);
  expect(width).toBe(175);
  expect(height).toBeCloseTo(175, 2);
});

test("appIconSvg draws both paths in black with their transforms, and none of Inkscape's metadata, size or layer offset", () => {
  const svg = appIconSvg();
  expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="[^"]+">.*<\/svg>$/);
  expect(svg).toContain(`viewBox="${APP_ICON_VIEW_BOX}"`);
  for (const { d, transform } of APP_ICON_PATHS) {
    expect(svg).toContain(`<path d="${d}" transform="${transform}" fill="${APP_ICON_COLOUR}"/>`);
  }
  expect(APP_ICON_COLOUR).toBe('#000000');
  // Nor a size of its own: it is drawn at the size it is given.
  expect(svg).not.toMatch(/inkscape|sodipodi|mm"|translate|\swidth="|\sheight="/);
  // Black alone: the beam is a gap, not a white shape over the cap.
  expect(svg).not.toMatch(/#fff/i);
});
