import { expect, openSeriesOne, test } from './trainer';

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
