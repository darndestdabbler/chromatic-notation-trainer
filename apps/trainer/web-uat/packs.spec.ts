import type { Page } from '@playwright/test';

import { expect, openSeriesOne, openSettings, test } from './trainer';

/** The first bar as it is drawn. */
const bar = (page: Page) => page.getByTestId('measure').innerHTML();

/** From the practice screen to the pack screen, by the settings popup. */
async function openPacks(page: Page) {
  await openSettings(page, 'General');
  await page.getByRole('button', { name: 'Notation pack' }).click();
  await expect(page.getByText('Current pack: Kite 4-369')).toBeVisible();
}

test('a bundled pack chosen is the one the bars are drawn in', async ({ page }) => {
  await openSeriesOne(page);
  const kite = await bar(page);
  await openPacks(page);
  await page.getByRole('button', { name: 'Use Heart-4-369' }).click();
  await expect(page.getByText('Current pack: Heart-4-369')).toBeVisible();
  await page.goBack();
  await expect(page.getByTestId('measure')).toBeVisible();
  expect(await bar(page)).not.toBe(kite);
});

test('a pack is loaded by its URL, and one that is not there leaves it in use', async ({ page, faults }) => {
  const url = 'https://notationtrainer.darndestdabbler.org/packs/oval-3-48/';
  await openSeriesOne(page);
  const kite = await bar(page);
  await openPacks(page);
  await page.getByRole('textbox', { name: 'Pack URL' }).fill(url);
  const manifest = page.waitForResponse(`${url}manifest.json`);
  await page.getByRole('button', { name: 'Load', exact: true }).click();
  expect((await manifest).status()).toBe(200);
  await expect(page.getByText('Current pack: Oval-3-48')).toBeVisible();

  const missing = 'https://notationtrainer.darndestdabbler.org/packs/no-such-pack/';
  await page.getByRole('textbox', { name: 'Pack URL' }).fill(missing);
  await page.getByRole('button', { name: 'Load', exact: true }).click();
  await expect(page.getByTestId('pack-error')).toContainText('Could not load that pack');
  await expect(page.getByText('Current pack: Oval-3-48')).toBeVisible();
  // The browser's own word for the 404 is the one error looked for here.
  expect(faults.splice(0)).toEqual([expect.stringContaining('404')]);

  await page.goBack();
  await expect(page.getByTestId('measure')).toBeVisible();
  expect(await bar(page)).not.toBe(kite);
});
