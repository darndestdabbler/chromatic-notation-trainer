import kiteConfig from '@cnt/core/fixtures/packs/kite-4-369/kite-4-369-config.json';
import kiteManifest from '@cnt/core/fixtures/packs/kite-4-369/manifest.json';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { Dimensions, StyleSheet } from 'react-native';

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
  expect(screen.getByText('Current pack: Kite 4-369')).toBeTruthy();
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
  expect(screen.getByText('Current pack: Kite 4-369')).toBeTruthy();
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

test('the pack screen offers the nine bundled packs, in their order', async () => {
  await render(<PackScreen />);
  const uses = screen.getAllByRole('button', { name: /^Use / });
  expect(uses).toHaveLength(9);
  uses.forEach((use, i) => expect(within(use).getByText(`Use ${BUNDLED_PACKS[i].manifest.name}`)).toBeTruthy());
});

test('each bundled pack is chosen with no fetch, and becomes current', async () => {
  await render(<PackScreen />);
  fetchMock.mockClear();
  for (const pack of BUNDLED_PACKS) {
    const { name } = pack.manifest;
    await fireEvent.press(screen.getByRole('button', { name: `Use ${name}` }));
    await waitFor(() => expect(screen.getByText(`Current pack: ${name}`)).toBeTruthy());
    expect(packs.get().pack).toBe(pack);
  }
  expect(fetchMock).not.toHaveBeenCalled();
});

test('Oval-4-369 is chosen with no fetch, its URL in the field, and Kite can be chosen back', async () => {
  await render(<PackScreen />);
  fetchMock.mockClear();
  await fireEvent.press(screen.getByRole('button', { name: 'Use Oval-4-369' }));
  await waitFor(() => expect(screen.getByText('Current pack: Oval-4-369')).toBeTruthy());
  expect(packs.get().pack).toBe(BUNDLED_PACKS[1]);
  expect(field().props.value).toBe(BUNDLED_PACKS[1].url);
  await fireEvent.press(screen.getByRole('button', { name: 'Use Kite 4-369' }));
  await waitFor(() => expect(screen.getByText('Current pack: Kite 4-369')).toBeTruthy());
  expect(packs.get().pack).toBe(BUNDLED_PACK);
  expect(fetchMock).not.toHaveBeenCalled();
});

test('each suggested site URL is a built pack’s homepage and loads that pack through the store', async () => {
  expect(SITE_PACKS.map((p) => p.id)).toEqual(BUNDLED_PACKS.map((p) => p.manifest.id));
  for (const { name, url, id } of SITE_PACKS) {
    expect(url).toBe(`https://notationtrainer.darndestdabbler.org/packs/${id}/`);
    expect(builtFile(id, 'manifest.json').homepage).toBe(url);
    await packs.load(url);
    expect(packs.get().error).toBeNull();
    expect(packs.get().pack.url).toBe(url);
    expect(packs.get().pack.manifest).toMatchObject({ id, name, built: { configurator: '1.5.0' } });
  }
});

/** A host element of the rendered tree: its props and its children. */
type Host = { props: { style?: unknown }; children: (Host | string)[] };
/** Every width in pixels a style under `node` sets. */
const widths = (node: Host): number[] => [
  StyleSheet.flatten(node.props.style as never)?.width,
  ...node.children.flatMap((c) => (typeof c === 'string' ? [] : widths(c))),
].filter((w): w is number => typeof w === 'number');
/** A phone on its side. */
const LANDSCAPE = { width: 640, height: 360, scale: 1, fontScale: 1 };
/** Runs `body` on a 640 by 360 window, and puts the window back after it, whether or not it passes. */
async function onLandscape(body: () => Promise<void>) {
  const before = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
  Dimensions.set({ window: LANDSCAPE, screen: LANDSCAPE });
  try {
    await body();
  } finally {
    await act(() => Dimensions.set(before));
  }
}

test('on a 640 by 360 window the pack screen scrolls, every pack, the field, the URLs and Load on it, no width wider than the window', async () => {
  await onLandscape(async () => {
    await render(<PackScreen />);
    const scroll = screen.getByTestId('pack-screen');
    expect(scroll.props.horizontal).toBeFalsy();
    for (const p of BUNDLED_PACKS) expect(within(scroll).getByRole('button', { name: `Use ${p.manifest.name}` })).toBeTruthy();
    for (const p of PACK_URLS) expect(within(scroll).getByRole('button', { name: p.name })).toBeTruthy();
    expect(within(scroll).getByLabelText('Pack URL')).toBeTruthy();
    expect(within(scroll).getByRole('button', { name: /^(Load|Loading…)$/ })).toBeTruthy();
    for (const width of widths(screen.root as unknown as Host)) expect(width).toBeLessThanOrEqual(LANDSCAPE.width - 2 * 16);
  });
});
