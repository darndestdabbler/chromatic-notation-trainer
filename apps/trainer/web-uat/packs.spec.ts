/// <reference types="node" />
import { join } from 'node:path';

import type { Page } from '@playwright/test';

import { expect, openSeriesOne, openSettings, test } from './trainer';

/** The first bar as it is drawn. */
const bar = (page: Page) => page.getByTestId('measure').innerHTML();

/** What is drawn in the first bar, whatever order its attributes were set in: a bar drawn anew keeps its elements. */
const drawing = (page: Page) =>
  page.getByTestId('measure').evaluate((svg) =>
    [...svg.querySelectorAll('*')].map((e) => [e.tagName, ...[...e.attributes].map((a) => `${a.name}=${a.value}`).sort()].join(' ')),
  );

/** From the practice screen to the pack screen, by the settings popup. */
async function openPacks(page: Page) {
  await openSettings(page, 'General');
  await page.getByRole('button', { name: 'Notation pack' }).click();
  await expect(page.getByText('Current pack: Oval-4-369')).toBeVisible();
}

/** Back from the pack screen to the settings popup it was opened from, and out of that to the practice screen. */
async function backToBars(page: Page) {
  await page.goBack();
  await expect(page.getByRole('button', { name: 'Notation pack' })).toBeVisible();
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page.getByTestId('popup')).toHaveCount(0);
  await expect(page.getByTestId('measure')).toBeVisible();
}

/** Chooses files in the picker Open a file brings up. */
async function openFile(page: Page, files: string | { name: string; mimeType: string; buffer: Buffer }) {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Open a file' }).click();
  await (await chooser).setFiles(files);
}

test('a bundled pack chosen is blue and the one the bars are drawn in, and Back is to the settings, to set its stem', async ({ page }) => {
  const BLUE = 'rgb(30, 136, 229)';
  await openSeriesOne(page);
  // Quarters, which have stems; series 1's whole notes have none.
  await openSettings(page, 'Progress');
  await page.getByRole('button', { name: /^Series 7 · / }).click();
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  const ovals = await bar(page);
  await openPacks(page);
  const use = (name: string) => page.getByRole('button', { name: `Use ${name}`, exact: true });
  await expect(use('Oval-4-369')).toHaveCSS('background-color', BLUE);
  await use('Heart-4-369').click();
  await expect(page.getByText('Current pack: Heart-4-369')).toBeVisible();
  await expect(use('Heart-4-369')).toHaveCSS('background-color', BLUE);
  await expect(use('Heart-4-369')).toHaveAttribute('aria-selected', 'true');
  await expect(use('Oval-4-369')).not.toHaveCSS('background-color', BLUE);
  await expect(use('Oval-4-369')).toHaveAttribute('aria-selected', 'false');

  await page.goBack();
  await expect(page.getByText(/^In use: Heart-4-369\./)).toBeVisible();
  const side = page.getByRole('button', { name: 'Stem: Side' });
  const middle = page.getByRole('button', { name: 'Stem: Middle' });
  await expect(side).toHaveCSS('background-color', BLUE);
  const atTheSide = await bar(page);
  expect(atTheSide).not.toBe(ovals);
  await middle.click();
  await expect(middle).toHaveCSS('background-color', BLUE);
  await expect(side).not.toHaveCSS('background-color', BLUE);
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  expect(await bar(page)).not.toBe(atTheSide);
});

test('Back from the pack screen opened from the à la carte rows is to the Series tab', async ({ page }) => {
  await openSeriesOne(page);
  await openSettings(page, 'Series');
  await page.getByRole('button', { name: 'À la carte' }).click();
  await page.getByRole('button', { name: 'Open or load…' }).click();
  await expect(page.getByText('Current pack: Oval-4-369')).toBeVisible();
  await page.goBack();
  await expect(page.getByTestId('tab-series')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open or load…' })).toBeVisible();
});

test('a pack is loaded by its URL, and one that is not there leaves it in use', async ({ page, faults }) => {
  const url = 'https://notationtrainer.darndestdabbler.org/packs/oval-3-48/';
  await openSeriesOne(page);
  const ovals = await bar(page);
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

  await backToBars(page);
  expect(await bar(page)).not.toBe(ovals);
});

test('a notation opened from a file is practised for a series, and is there after a restart', async ({ page }) => {
  await openSeriesOne(page);
  await openPacks(page);
  await page.getByRole('button', { name: 'Use Kite 4-369' }).click();
  await expect(page.getByText('Current pack: Kite 4-369')).toBeVisible();
  await backToBars(page);
  const kite = await drawing(page);
  await openSettings(page, 'General');
  await page.getByRole('button', { name: 'Notation pack' }).click();
  // From another notation, so that the bars show the file is the one in use.
  await page.getByRole('button', { name: 'Use Oval-3-48' }).click();
  await expect(page.getByText('Current pack: Oval-3-48')).toBeVisible();
  await openFile(page, join(__dirname, '../../../packages/core/fixtures/packs/kite-4-369/kite-4-369-config.json'));
  // The name its maker gave it in the Configurator.
  const inUse = page.getByText('Current pack: Kite 4-369 (Procedure)');
  await expect(inUse).toBeVisible();
  await expect(page.getByText('kite-4-369-config.json, opened from a file')).toBeVisible();
  await backToBars(page);
  expect(await drawing(page)).toEqual(kite);

  // The series' first bar is played through, a Listen and a Your turn, and each of its eight is marked.
  await openSettings(page, 'General');
  await page.getByRole('button', { name: 'Speed 2x' }).click();
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByRole('button', { name: 'Passes: ∞' }).click();
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByTestId('present-play')).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Leave presentation mode' }).click();
  for (let n = 1; n <= 8; n++) {
    await expect(page.getByRole('button', { name: `Place: Series 1 · bar ${n} of 8` })).toBeVisible();
    await page.getByRole('button', { name: 'Got it' }).click();
    await page.getByRole('button', { name: 'Next', exact: true }).click();
  }
  await expect(page.getByRole('button', { name: 'Place: Series 2 · bar 1 of 8' })).toBeVisible();
  const next = await drawing(page);

  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Place: Series 2 · bar 1 of 8' })).toBeVisible();
  await expect.poll(() => drawing(page)).toEqual(next);
  await openSettings(page, 'General');
  await expect(page.getByText(/^In use: Kite 4-369 \(Procedure\)\./)).toBeVisible();
  await page.getByRole('button', { name: 'Notation pack' }).click();
  await expect(inUse).toBeVisible();
  await expect(page.getByTestId('own-pack')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Remove Kite 4-369 (Procedure)' })).toBeVisible();
});

test('a file that is no notation is refused in words, and the pack in use stays', async ({ page }) => {
  await openSeriesOne(page);
  await openPacks(page);
  await openFile(page, { name: 'shopping.json', mimeType: 'application/json', buffer: Buffer.from('{ "eggs": 6 }') });
  await expect(page.getByTestId('file-error')).toHaveText('Could not open shopping.json: version: is missing');
  await openFile(page, { name: 'notes.json', mimeType: 'application/json', buffer: Buffer.from('eggs, milk') });
  await expect(page.getByTestId('file-error')).toHaveText('Could not open notes.json: is not JSON');
  await expect(page.getByText('Current pack: Oval-4-369')).toBeVisible();
  await expect(page.getByTestId('own-pack')).toHaveCount(0);
});
