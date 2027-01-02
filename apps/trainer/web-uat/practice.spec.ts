import type { Page } from '@playwright/test';

import { expect, openSeriesOne, openSettings, test } from './trainer';

const html = (page: Page, testId: string) => page.getByTestId(testId).innerHTML();

test('an exercise is heard in Listen, silent in Your turn, and marked Got it', async ({ page }) => {
  // Every sound the page starts, counted: Web Audio plays them where a test cannot hear.
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    Object.assign(window, { sounds: 0 });
    AudioBufferSourceNode.prototype.start = function (...args) {
      (window as unknown as { sounds: number }).sounds++;
      return start.apply(this, args);
    };
  });
  const sounds = () => page.evaluate(() => (window as unknown as { sounds: number }).sounds);

  await openSeriesOne(page);
  await openSettings(page, 'General');
  await page.getByRole('button', { name: 'Speed 2x' }).click();
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  // One Listen and one Your turn, then the end.
  await page.getByRole('button', { name: 'Passes: ∞' }).click();
  const [bar, keyboard] = [await html(page, 'measure'), await html(page, 'fingering')];
  // The scale card has played its scale as it opened.
  const before = await sounds();

  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByTestId('count-in')).toBeVisible();
  // Listen: its half of the toggle is the one drawn white, the note sounds, and its head and its key are marked.
  expect(await html(page, 'pass-listen')).toContain('#ffffff');
  await expect.poll(() => html(page, 'measure')).not.toBe(bar);
  await expect.poll(sounds).toBeGreaterThan(before);
  const heard = await sounds();

  // Your turn follows by itself: counted in, the head lit again, no key marked and nothing sounded.
  await expect.poll(() => html(page, 'pass-your-turn'), { timeout: 15_000 }).toContain('#ffffff');
  await expect(page.getByTestId('count-in')).toBeVisible();
  await expect.poll(() => html(page, 'measure')).toBe(bar);
  await expect.poll(() => html(page, 'measure')).not.toBe(bar);
  expect(await html(page, 'fingering')).not.toBe(keyboard);
  await expect(page.getByTestId('present-play')).toBeVisible({ timeout: 15_000 });
  expect(await sounds()).toBe(heard);

  await page.getByRole('button', { name: 'Leave presentation mode' }).click();
  const unmarked = await html(page, 'got-it');
  await page.getByRole('button', { name: 'Got it' }).click();
  await expect.poll(() => html(page, 'got-it')).not.toBe(unmarked);
  await openSettings(page, 'Progress');
  await expect(page.getByTestId('tab-progress').getByText('✓')).toHaveCount(1);
});

test('a song is opened from the places and its key changed', async ({ page }) => {
  await openSeriesOne(page);
  await page.getByRole('button', { name: /^Place: / }).click();
  await page.getByRole('button', { name: /Frère Jacques/ }).click();
  await expect(page.getByTestId('series')).toHaveText('Frère Jacques');
  const inC = await html(page, 'tape-line');
  await page.getByRole('button', { name: 'Key: C' }).click();
  await expect(page.getByRole('button', { name: 'Key: G' })).toBeVisible();
  await expect.poll(() => html(page, 'tape-line')).not.toBe(inC);
});

/** How far each of the clef's digits stands inside the tape's window, in pixels from the window's left and right edges. */
const clefInside = (page: Page) =>
  page.evaluate(() => {
    const tape = document.querySelector('[data-testid="tape"]')!;
    const window = tape.getBoundingClientRect();
    return [...tape.querySelectorAll('text.clef')].map((digit) => {
      const { left, right } = digit.getBoundingClientRect();
      return { left: left - window.left, right: window.right - right };
    });
  });

/** Both of the clef's digits are there, and neither is cut by the tape's window. */
function expectWhole(digits: { left: number; right: number }[]) {
  expect(digits).toHaveLength(2);
  for (const { left, right } of digits) {
    expect(left).toBeGreaterThanOrEqual(0);
    expect(right).toBeGreaterThanOrEqual(0);
  }
}

/** Where the staff starts on the tape, its leftmost level line, in pixels from the left of the browser's window. */
const staffLeft = (page: Page) =>
  page.evaluate(() => {
    const level = [...document.querySelectorAll('[data-testid="tape"] line')].filter((l) => l.getAttribute('y1') === l.getAttribute('y2'));
    return Math.min(...level.map((l) => l.getBoundingClientRect().left));
  });

for (const pack of ['Oval-4-48', 'Oval-3-48']) {
  test(`a song's staff starts at the window's left edge in ${pack} at rest, its clef whole then and as its first note sounds`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openSeriesOne(page);
    await openSettings(page, 'General');
    await page.getByRole('button', { name: 'Notation pack' }).click();
    await page.getByRole('button', { name: `Use ${pack}`, exact: true }).click();
    await expect(page.getByText(`Current pack: ${pack}`)).toBeVisible();
    await page.goBack();
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await page.getByRole('button', { name: /^Place: / }).click();
    await page.getByRole('button', { name: /Mary Had a Little Lamb/ }).click();
    await expect(page.getByTestId('series')).toHaveText('Mary Had a Little Lamb');
    await expect(page.getByTestId('tape')).toBeVisible();
    expectWhole(await clefInside(page));
    expect(Math.abs(await staffLeft(page))).toBeLessThan(1);
    // The phone turned, and back.
    await page.setViewportSize({ width: 844, height: 390 });
    await expect.poll(async () => Math.abs(await staffLeft(page))).toBeLessThan(1);
    expectWhole(await clefInside(page));
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByTestId('tape')).toBeVisible();

    // The tape moves on as soon as the note sounds, so the page itself looks, in the frame the band first lights it.
    await page.evaluate(() => {
      const seen = new MutationObserver(() => {
        if (!document.querySelector('[data-testid="tape-band"]')) return;
        seen.disconnect();
        const left = document.querySelector('[data-testid="tape"]')!.getBoundingClientRect().left;
        const digits = [...document.querySelectorAll('[data-testid="tape"] text.clef')];
        Object.assign(window, { clefLefts: digits.map((digit) => digit.getBoundingClientRect().left - left) });
      });
      seen.observe(document.body, { childList: true, subtree: true });
    });
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    const lefts = () => page.evaluate(() => (window as unknown as { clefLefts?: number[] }).clefLefts);
    await expect.poll(lefts, { timeout: 15_000 }).toHaveLength(2);
    for (const left of (await lefts())!) expect(left).toBeGreaterThanOrEqual(0);
  });
}
