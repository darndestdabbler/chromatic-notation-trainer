/// <reference types="node" />
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { expect, test as base, type Page } from '@playwright/test';

const REPOSITORY = join(__dirname, '../../..');
const SITE = 'https://notationtrainer.darndestdabbler.org/';
/** Where the trainer's site keeps what the app asks of it, by the address's first folder. */
const SITE_FOLDERS: Record<string, string> = { packs: 'packages/packs/built', programs: 'site/programs' };

/** What the trainer's site answers for a path: the repository's own file, or undefined where the site has none. */
function siteFile(pathname: string): string | undefined {
  const [folder, ...rest] = pathname.slice(1).split('/');
  const file = SITE_FOLDERS[folder] && join(REPOSITORY, SITE_FOLDERS[folder], ...rest);
  return file && existsSync(file) ? file : undefined;
}

/**
 * Playwright's test, with no request leaving the machine: the exported files come from the local server, the
 * trainer's packs and programs from this repository (a 404 where it has none), and anything else is cut off. A test
 * fails on a request cut off, on an error on the console and on one thrown in the page.
 */
export const test = base.extend<{ faults: string[] }>({
  faults: [
    async ({ context, page, baseURL }, use) => {
      const faults: string[] = [];
      page.on('pageerror', (error) => faults.push(`thrown: ${error.message}`));
      page.on('console', (message) => {
        if (message.type() === 'error') faults.push(`console: ${message.text()}`);
      });
      await context.route('**/*', async (route) => {
        const url = route.request().url();
        if (url.startsWith(`${baseURL}/`)) return route.continue();
        const path = url.startsWith(SITE) ? siteFile(new URL(url).pathname) : undefined;
        if (path) return route.fulfill({ path, headers: { 'Access-Control-Allow-Origin': '*' } });
        if (url.startsWith(SITE)) return route.fulfill({ status: 404, headers: { 'Access-Control-Allow-Origin': '*' } });
        faults.push(`asked of the network: ${url}`);
        return route.abort();
      });
      await use(faults);
      expect(faults).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** Opens the app and leaves the C major scale's card for series 1, as a new student does. */
export async function openSeriesOne(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Start series 1' }).click();
  await expect(page.getByTestId('measure')).toBeVisible();
}

/** Opens the settings popup from the gear, on the tab named. */
export async function openSettings(page: Page, tab: 'General' | 'Series' | 'Progress' | 'About') {
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('tab', { name: tab }).click();
}
