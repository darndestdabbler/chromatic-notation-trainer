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
