import { join } from 'node:path';

import { expect, openSeriesOne, openSettings, test } from './trainer';

const OCTAVES = 'https://notationtrainer.darndestdabbler.org/programs/octaves.abc';

test("a teacher's program is opened from its link and practised", async ({ page }) => {
  await openSeriesOne(page);
  await openSettings(page, 'Series');
  await expect(page.getByTestId('tab-series').getByText('Practice', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Open a link' }).click();
  await page.getByRole('textbox', { name: "The program's link" }).fill(OCTAVES);
  await page.getByRole('button', { name: 'Open', exact: true }).click();
  await expect(page.getByTestId('tab-series').getByText(/^Octaves · \d+ series$/)).toBeVisible();
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page.getByTestId('series')).toContainText('Over ');
  await expect(page.getByTestId('measure')).toBeVisible();
});

test("a teacher's program is opened from a file, and one with a chord in it refused in words", async ({ page }) => {
  await openSeriesOne(page);
  await openSettings(page, 'Series');
  const tab = page.getByTestId('tab-series');

  let chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Open a file' }).click();
  await (await chooser).setFiles(join(__dirname, '../../../site/programs/durations.abc'));
  await expect(tab.getByText(/^durations\.abc, opened /)).toBeVisible();

  await page.getByRole('button', { name: 'Open another' }).click();
  chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Open a file' }).click();
  const chords = '%%program-title Chords\n\nX:1\nT:Two at once\n%%series bars\nM:4/4\nL:1/4\nK:C\nC D [CE] F |]\n';
  await (await chooser).setFiles({ name: 'chords.abc', mimeType: 'text/plain', buffer: Buffer.from(chords) });
  const fault = page.getByTestId('program-fault');
  await expect(fault).toContainText('chords.abc was not opened');
  await expect(fault).toContainText(/Line 9: .*chords are not supported yet/);
  // The program open stays open.
  await expect(tab.getByText(/^durations\.abc, opened /)).toBeVisible();
});
