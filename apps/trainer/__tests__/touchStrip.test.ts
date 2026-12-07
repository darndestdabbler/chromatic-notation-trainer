import { landscapeRegions } from '../src/layout/landscape';
import { TOUCH_BUTTON_PIXELS, touchRange } from '../src/layout/touchStrip';

const PAD = 16;
/** The landscape strip of a 640 by 360 window, less its padding. */
const LANDSCAPE = landscapeRegions({ width: 640, height: 360 }).instrument.width - 2 * PAD;
/** The portrait column of a 360 by 640 window, less its padding. */
const PORTRAIT = 360 - 2 * PAD;

const C4 = 60;
const C5 = 72;
const E5 = 76;

test('the least button widths are the landscape strip\'s and a narrower portrait one', () => {
  expect(TOUCH_BUTTON_PIXELS).toEqual({ landscape: 56, portrait: 43 });
});

test('a 640 by 360 strip holds C4 to E5, a 360 by 640 one C4 to C5', () => {
  expect(touchRange({ lowest: C4, highest: C5 }, LANDSCAPE, true)).toEqual({ lowest: C4, highest: E5 });
  expect(touchRange({ lowest: C4, highest: C5 }, PORTRAIT, false)).toEqual({ lowest: C4, highest: C5 });
});

test('the range starts at the C at or below the part\'s lowest note', () => {
  expect(touchRange({ lowest: 64, highest: 67 }, LANDSCAPE, true)).toEqual({ lowest: C4, highest: E5 });
  expect(touchRange({ lowest: 71, highest: 74 }, LANDSCAPE, true)?.lowest).toBe(C4);
  expect(touchRange({ lowest: C5, highest: 74 }, LANDSCAPE, true)?.lowest).toBe(C5);
});

test('a part wider than the range is not fitted, never transposed', () => {
  expect(touchRange({ lowest: C4, highest: E5 + 1 }, LANDSCAPE, true)).toBeUndefined();
  expect(touchRange({ lowest: 62, highest: 84 }, LANDSCAPE, true)).toBeUndefined();
  expect(touchRange({ lowest: C4, highest: C5 }, 10, true)).toBeUndefined();
});

test('a part landscape holds and portrait does not is fitted in landscape only', () => {
  const part = { lowest: 62, highest: 74 };
  expect(touchRange(part, LANDSCAPE, true)).toEqual({ lowest: C4, highest: E5 });
  expect(touchRange(part, PORTRAIT, false)).toBeUndefined();
});
