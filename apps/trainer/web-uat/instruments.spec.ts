import { KEY_COLOURS } from '@cnt/core';
import type { Page } from '@playwright/test';

import { expect, openSeriesOne, openSettings, test } from './trainer';

/** Each instrument with its bank's folder and what is shown for it; Touch plays the piano's bank, loaded already. */
for (const [name, bank, shows] of [
  ['Mandolin', 'mandolin', 'fingering'],
  ['Ukulele', 'ukulele', 'fingering'],
  ['Recorder', 'recorder', 'fingering'],
  ['Touch', null, 'touch'],
] as const) {
  test(`${name} chosen in the Piano's place, and the Piano again`, async ({ page }) => {
    await openSeriesOne(page);
    const keyboard = await page.getByTestId('fingering').innerHTML();
    const sample = bank && page.waitForResponse((r) => r.url().includes(`/sounds/${bank}/`));

    await page.getByRole('button', { name: 'Instrument: Piano' }).click();
    await page.getByRole('button', { name, exact: true }).click();
    await expect(page.getByRole('button', { name: `Instrument: ${name}` })).toBeVisible();
    await expect(page.getByTestId(shows)).toBeVisible();
    if (sample) {
      expect((await sample).status()).toBe(200);
      expect(await page.getByTestId('fingering').innerHTML()).not.toBe(keyboard);
    }

    await page.getByRole('button', { name: `Instrument: ${name}` }).click();
    await page.getByRole('button', { name: 'Piano', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Instrument: Piano' })).toBeVisible();
    expect(await page.getByTestId('fingering').innerHTML()).toBe(keyboard);
  });
}

/** Hexagons far apart on Touch, by their pitches: F#3 and B3 at the foot's two ends, D4 within, F5 and F#5 above. */
const FAR_APART = [54, 59, 62, 77, 78];

/** What the page saw, counted from its opening: the sounds started, the mouse's releases and the scrolls. */
interface Seen {
  sounds: number;
  mouseUps: number;
  scrolls: number;
}
const seen = (page: Page) => page.evaluate(() => (window as unknown as { seen: Seen }).seen);

/** Opens the trainer with Touch chosen, what the page sees counted. */
async function openTouch(page: Page) {
  await page.addInitScript(() => {
    const counts = { sounds: 0, mouseUps: 0, scrolls: 0 };
    (window as unknown as { seen: typeof counts }).seen = counts;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...at) {
      counts.sounds += 1;
      return start.apply(this, at);
    };
    window.addEventListener('mouseup', () => (counts.mouseUps += 1), true);
    window.addEventListener('scroll', () => (counts.scrolls += 1), true);
  });
  await openSeriesOne(page);
  await page.getByRole('button', { name: 'Instrument: Piano' }).click();
  await page.getByRole('button', { name: 'Touch', exact: true }).click();
  await expect(page.getByTestId('touch')).toBeVisible();
}

/** A hexagon's centre in the window, by its pitch. */
const centre = (page: Page, pitch: number) =>
  page.getByTestId('touch').locator(`#note-comb-${pitch}`).evaluate((g) => {
    const { e, f } = (g as SVGGElement).getScreenCTM()!;
    return { x: e, y: f };
  });

/** The pitches of the hexagons drawn pressed. */
const pressed = (page: Page) =>
  page.getByTestId('touch-marks').evaluate(
    (marks, colour) =>
      [...marks.querySelectorAll('[id^="note-comb-"]')]
        .filter((g) => g.querySelector(`[stroke="${colour}"]`))
        .map((g) => Number(g.id.replace('note-comb-', ''))),
    KEY_COLOURS.pressed,
  );

/** How far what is round an element can scroll down, in pixels. */
function roomToScroll(element: Element): number {
  let room = 0;
  for (let e: Element | null = element; e; e = e.parentElement) room = Math.max(room, e.scrollHeight - e.clientHeight - e.scrollTop);
  return room;
}

type Place = { x: number; y: number };
/** A finger, or the mouse: its landing, its move and its lift. */
interface Hand {
  down(at: Place): Promise<void>;
  move(to: Place): Promise<void>;
  up(): Promise<void>;
}
const HANDS: Record<string, (page: Page) => Promise<Hand>> = {
  'a finger': async (page) => {
    const browser = await page.context().newCDPSession(page);
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: Place[]) =>
      browser.send('Input.dispatchTouchEvent', { type, touchPoints }).then(() => {});
    return { down: (at) => send('touchStart', [at]), move: (to) => send('touchMove', [to]), up: () => send('touchEnd', []) };
  },
  'the mouse': async (page) => ({
    down: async (at) => {
      await page.mouse.move(at.x, at.y);
      await page.mouse.down();
    },
    move: (to) => page.mouse.move(to.x, to.y, { steps: 1 }),
    up: () => page.mouse.up(),
  }),
};

for (const [name, handOn] of Object.entries(HANDS)) {
  test(`Touch struck with ${name}: each hexagon marks its own and sounds once`, async ({ page }) => {
    await openTouch(page);
    const hand = await handOn(page);
    for (const pitch of FAR_APART) {
      const before = await seen(page);
      await hand.down(await centre(page, pitch));
      await expect.poll(() => pressed(page)).toEqual([pitch]);
      await hand.up();
      await expect.poll(() => pressed(page)).toEqual([]);
      // The mouse's own release, or the one a browser sends after a finger's tap.
      await expect.poll(async () => (await seen(page)).mouseUps).toBe(before.mouseUps + 1);
      expect((await seen(page)).sounds).toBe(before.sounds + 1);
      expect(await pressed(page)).toEqual([]);
    }
  });

  test(`Touch plucked with ${name}: a pull up off the comb sounds its note once, the page still`, async ({ page }) => {
    await openTouch(page);
    await openSettings(page, 'General');
    await page.getByRole('button', { name: /^Pluck \(/ }).click();
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    // Too short for the page, so a pull up could scroll it.
    await page.setViewportSize({ width: 412, height: 500 });
    await expect.poll(() => page.getByTestId('noteComb').evaluate(roomToScroll)).toBeGreaterThan(0);
    const hand = await handOn(page);
    const from = await centre(page, 76);
    const before = await seen(page);

    await hand.down(from);
    await expect.poll(() => pressed(page)).toEqual([76]);
    expect((await seen(page)).sounds).toBe(before.sounds);
    for (let y = from.y - 20; y > from.y - 220; y -= 20) await hand.move({ x: from.x, y });
    await expect.poll(async () => (await seen(page)).sounds).toBe(before.sounds + 1);
    expect(await pressed(page)).toEqual([76]);
    await hand.up();
    await expect.poll(() => pressed(page)).toEqual([]);

    expect(await seen(page)).toMatchObject({ sounds: before.sounds + 1, scrolls: before.scrolls });
    expect(await page.evaluate(() => String(window.getSelection()))).toBe('');
  });
}
