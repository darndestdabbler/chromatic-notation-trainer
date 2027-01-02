import { expect, openSeriesOne, openSettings, test } from './trainer';

test('the settings, the pack and the progress are still there after a reload', async ({ page }) => {
  await openSeriesOne(page);
  await page.getByRole('button', { name: 'Got it' }).click();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  const place = (await page.getByRole('button', { name: /^Place: / }).getAttribute('aria-label'))!;
  await openSettings(page, 'General');
  await page.getByRole('button', { name: 'Mandolin' }).click();
  await page.getByRole('button', { name: 'Speed 1.5x' }).click();
  await page.getByRole('button', { name: 'Colorblind-safe' }).click();
  await page.getByRole('button', { name: 'Notation pack' }).click();
  await page.getByRole('button', { name: 'Use Kite 4-369' }).click();
  await page.goBack();

  await page.reload();
  await expect(page.getByRole('button', { name: 'Instrument: Mandolin' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Speed 1.5x' })).toBeVisible();
  await expect(page.getByRole('button', { name: place })).toBeVisible();
  await openSettings(page, 'Progress');
  await expect(page.getByTestId('tab-progress').getByText('✓')).toHaveCount(1);
  await page.getByRole('tab', { name: 'General' }).click();
  await expect(page.getByRole('button', { name: 'Colorblind-safe' })).toHaveCSS('background-color', 'rgb(30, 136, 229)');
  await page.getByRole('button', { name: 'Notation pack' }).click();
  await expect(page.getByText('Current pack: Kite 4-369')).toBeVisible();
});

test("a teacher's program and its own progress are still there after a reload", async ({ page }) => {
  await openSeriesOne(page);
  await openSettings(page, 'Series');
  await page.getByRole('button', { name: 'Open a link' }).click();
  await page
    .getByRole('textbox', { name: "The program's link" })
    .fill('https://notationtrainer.darndestdabbler.org/programs/octaves.abc');
  await page.getByRole('button', { name: 'Open', exact: true }).click();
  await expect(page.getByTestId('tab-series').getByText(/^Octaves · /)).toBeVisible();
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByRole('button', { name: 'Got it' }).click();
  const title = await page.getByTestId('series').innerText();

  await page.reload();
  await expect(page.getByTestId('series')).toHaveText(title);
  await openSettings(page, 'Progress');
  await expect(page.getByTestId('tab-progress').getByText('Octaves', { exact: true })).toBeVisible();
  await expect(page.getByTestId('tab-progress').getByText('✓')).toHaveCount(1);
});
