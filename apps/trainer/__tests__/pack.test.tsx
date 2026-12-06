import kiteConfig from '@cnt/core/fixtures/packs/kite-4-369/kite-4-369-config.json';
import kiteManifest from '@cnt/core/fixtures/packs/kite-4-369/manifest.json';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import PackScreen from '../src/app/pack';
import { BUNDLED_PACK, BUNDLED_PACKS, PACK_URLS, packs } from '../src/pack/packStore';

declare const __dirname: string;
const { readFileSync } = require('fs') as { readFileSync: (path: string, encoding: 'utf8') => string };

const LOCAL = PACK_URLS.find((p) => p.name === 'Local Kite')!.url;
/** The suggestions on the trainer's site, each a pack built by packages/packs at packs/<id>/. */
const SITE_PACKS = PACK_URLS.filter((p) => p.url !== LOCAL).map((p) => ({ ...p, id: p.url.split('/').at(-2)! }));
const builtFile = (id: string, name: string) =>
  JSON.parse(readFileSync(`${__dirname}/../../../packages/packs/built/${id}/${name}`, 'utf8'));

/**
 * A fetch serving the Kite pack, renamed, at the local URL, and each built
 * pack at its suggested site URL; anything else is a 404.
 */
const files: Record<string, unknown> = {
  [`${LOCAL}manifest.json`]: { ...kiteManifest, name: 'Kite served locally' },
  [`${LOCAL}kite-4-369-config.json`]: kiteConfig,
};
for (const { url, id } of SITE_PACKS) {
  const manifest = builtFile(id, 'manifest.json');
  files[`${url}manifest.json`] = manifest;
  files[`${url}${manifest.config}`] = builtFile(id, manifest.config);
}
const fetchMock = jest.fn(async (url: string) => {
  const body = files[url];
  return { ok: body !== undefined, status: body === undefined ? 404 : 200, text: async () => JSON.stringify(body) };
});

beforeAll(() => {
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});

const field = () => screen.getByLabelText('Pack URL');

// The tests share the app's one pack store and run in order: the bundled
// pack, a bad URL, then a good one.

test('the pack screen shows the current pack and its URL in the field', async () => {
  await render(<PackScreen />);
  expect(screen.getByText('Current pack: Oval-4-369')).toBeTruthy();
  expect(field().props.value).toBe(BUNDLED_PACK.url);
  expect(screen.queryByTestId('pack-error')).toBeNull();
});

test('each default fills the field with its URL', async () => {
  await render(<PackScreen />);
  for (const p of PACK_URLS) {
    await fireEvent.press(screen.getByRole('button', { name: p.name }));
    expect(field().props.value).toBe(p.url);
  }
});

test("a URL that fails to load keeps the current pack and shows the core's error", async () => {
  await render(<PackScreen />);
  await fireEvent.changeText(field(), 'http://localhost:8080/missing/');
  await fireEvent.press(screen.getByRole('button', { name: 'Load' }));
  await waitFor(() => expect(screen.getByTestId('pack-error')).toBeTruthy());
  expect(screen.getByText(/http:\/\/localhost:8080\/missing\/manifest\.json: could not be fetched: status 404/)).toBeTruthy();
  expect(screen.getByText('Current pack: Oval-4-369')).toBeTruthy();
  expect(packs.get().pack).toBe(BUNDLED_PACK);
});

test('a URL that loads becomes the current pack and clears the error', async () => {
  await render(<PackScreen />);
  await fireEvent.press(screen.getByRole('button', { name: 'Local Kite' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Load' }));
  await waitFor(() => expect(screen.getByText('Current pack: Kite served locally')).toBeTruthy());
  expect(screen.queryByTestId('pack-error')).toBeNull();
  expect(fetchMock).toHaveBeenCalledWith(`${LOCAL}manifest.json`);
});

test('an empty field cannot be loaded', async () => {
  await render(<PackScreen />);
  await fireEvent.changeText(field(), '  ');
  expect(screen.getByRole('button', { name: 'Load' })).toBeDisabled();
});

test('the pack screen offers the four bundled packs', async () => {
  await render(<PackScreen />);
  for (const name of ['Kite 4-369', 'Oval-4-369', 'Oval-3-3579', 'Oval-3-48']) {
    expect(screen.getByRole('button', { name: `Use ${name}` })).toBeTruthy();
  }
});

test('choosing Oval-3-3579 makes it current with no fetch', async () => {
  await render(<PackScreen />);
  fetchMock.mockClear();
  await fireEvent.press(screen.getByRole('button', { name: 'Use Oval-3-3579' }));
  await waitFor(() => expect(screen.getByText('Current pack: Oval-3-3579')).toBeTruthy());
  expect(packs.get().pack).toBe(BUNDLED_PACKS[2]);
  expect(fetchMock).not.toHaveBeenCalled();
});

test('Kite is chosen with no fetch, and Oval-4-369 can be chosen back', async () => {
  await render(<PackScreen />);
  fetchMock.mockClear();
  await fireEvent.press(screen.getByRole('button', { name: 'Use Kite 4-369' }));
  await waitFor(() => expect(screen.getByText('Current pack: Kite 4-369')).toBeTruthy());
  expect(packs.get().pack).toBe(BUNDLED_PACKS[0]);
  expect(field().props.value).toBe(BUNDLED_PACKS[0].url);
  await fireEvent.press(screen.getByRole('button', { name: 'Use Oval-4-369' }));
  await waitFor(() => expect(screen.getByText('Current pack: Oval-4-369')).toBeTruthy());
  expect(packs.get().pack).toBe(BUNDLED_PACK);
  expect(fetchMock).not.toHaveBeenCalled();
});

test('each suggested site URL is a built pack’s homepage and loads that pack through the store', async () => {
  expect(SITE_PACKS.map((p) => p.id)).toEqual(['kite-4-369', 'oval-4-369', 'oval-3-3579', 'oval-3-48']);
  for (const { name, url, id } of SITE_PACKS) {
    expect(url).toBe(`https://notationtrainer.darndestdabbler.org/packs/${id}/`);
    expect(builtFile(id, 'manifest.json').homepage).toBe(url);
    await packs.load(url);
    expect(packs.get().error).toBeNull();
    expect(packs.get().pack.url).toBe(url);
    expect(packs.get().pack.manifest).toMatchObject({ id, name, built: { configurator: '1.2.0' } });
  }
});
