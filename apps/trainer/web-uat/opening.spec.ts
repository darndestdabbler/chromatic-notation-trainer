import { expect, test } from './trainer';

const TITLE = 'Chromatic Notation Trainer';

test('the app opens on its practice screen, every sample loaded', async ({ page }) => {
  const sounds: number[] = [];
  page.on('response', (response) => {
    if (/\.(mp3|wav)$/.test(new URL(response.url()).pathname)) sounds.push(response.status());
  });
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(page).toHaveTitle(TITLE);
  await expect(page.getByTestId('top-line')).toBeVisible();
  // The piano's twenty samples and the metronome's click, waited for: a busy machine's network goes idle between them.
  await expect.poll(() => sounds).toEqual(Array(21).fill(200));
});

for (const [address, heading, shows] of [
  ['/about', 'About', 'about-screen'],
  ['/pack', 'Notation pack', 'pack-screen'],
  ['/settings', 'Settings', null],
  ['/progress', 'Progress', null],
] as const) {
  test(`${address} opens by its own address`, async ({ page, request }) => {
    const html = await (await request.get(address)).text();
    expect(html).toContain(`<title>${TITLE}</title>`);
    expect(html).toContain('<meta name="description" content="Learn to read a chromatic notation');
    await page.goto(address, { waitUntil: 'networkidle' });
    await expect(page).toHaveTitle(TITLE);
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
    if (shows) await expect(page.getByTestId(shows)).toBeVisible();
  });
}
