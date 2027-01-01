import kiteConfig from '@cnt/core/fixtures/packs/kite-4-369/kite-4-369-config.json';
import kiteManifest from '@cnt/core/fixtures/packs/kite-4-369/manifest.json';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Dimensions, StyleSheet } from 'react-native';

import PackScreen from '../src/app/pack';
import { BUNDLED_PACK, BUNDLED_PACKS, PACK_URLS, packs } from '../src/pack/packStore';

jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
let mockParams: { file?: string } = {};
jest.mock('expo-router', () => ({ router: { setParams: jest.fn() }, useLocalSearchParams: () => mockParams }));
const mockRead = jest.fn();
jest.mock('expo-file-system', () => ({ File: jest.fn((uri: string) => ({ text: async () => mockRead(uri) })) }));
const pickDocument = require('expo-document-picker').getDocumentAsync as jest.Mock;
/** The picker gives these files, by name, as the browser's does. */
const picks = (files: Record<string, unknown>) =>
  pickDocument.mockResolvedValue({
    canceled: false,
    assets: Object.entries(files).map(([name, json]) => ({ name, uri: `blob:${name}`, file: { text: async () => JSON.stringify(json) } })),
  });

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

const KITE = BUNDLED_PACKS.find((p) => p.manifest.id === 'kite-4-369')!;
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

test('the pack screen offers the nine bundled packs, in their order', async () => {
  await render(<PackScreen />);
  const all = screen.getAllByRole('button', { name: /^Use / });
  // The tenth is the pack the test before loaded by its URL, under Your packs.
  expect(all).toHaveLength(10);
  expect(within(all[9]).getByText('Use Kite served locally')).toBeTruthy();
  const uses = all.slice(0, 9);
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

test('Kite 4-369 is chosen with no fetch, its URL in the field, and Oval-4-369 can be chosen back', async () => {
  await render(<PackScreen />);
  fetchMock.mockClear();
  await fireEvent.press(screen.getByRole('button', { name: 'Use Kite 4-369' }));
  await waitFor(() => expect(screen.getByText('Current pack: Kite 4-369')).toBeTruthy());
  expect(packs.get().pack).toBe(KITE);
  expect(field().props.value).toBe(KITE.url);
  await fireEvent.press(screen.getByRole('button', { name: 'Use Oval-4-369' }));
  await waitFor(() => expect(screen.getByText('Current pack: Oval-4-369')).toBeTruthy());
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
    expect(packs.get().pack.manifest).toMatchObject({ id, name, built: { configurator: '1.7.2' } });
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

/** Takes the learner's own packs off the store the tests share, and puts Oval-4-369 back. */
const clearOwn = async () => {
  for (const p of packs.get().own) await act(() => packs.remove(p));
  await act(() => packs.choose(BUNDLED_PACK));
};
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const ovals = { ...kiteConfig, meta: { notationLabel: 'Whole-tone ovals' } };

test('with no pack of the learner\'s own there is no such heading, and Open a file is between the bundled packs and the URL', async () => {
  await clearOwn();
  await render(<PackScreen />);
  expect(screen.queryByText('Your packs')).toBeNull();
  const names = screen.getAllByRole('button').map((b) => within(b).getByText(/./).props.children);
  expect(names.slice(8, 11)).toEqual(['Use Para-3-3579', 'Open a file', 'Oval-4-369']);
});

test('a notation opened from a file is in use at once and listed with its file, chosen again from there, and removed', async () => {
  await clearOwn();
  await render(<PackScreen />);
  fetchMock.mockClear();
  picks({ 'whole-tone-ovals.json': ovals });
  await press('Open a file');
  await waitFor(() => expect(screen.getByText('Current pack: Whole-tone ovals')).toBeTruthy());
  expect(screen.getByText('whole-tone-ovals.json, opened from a file')).toBeTruthy();
  expect(screen.getByText('Your packs')).toBeTruthy();
  expect(within(screen.getByTestId('own-pack')).getByText('whole-tone-ovals.json')).toBeTruthy();

  await press('Use Kite 4-369');
  await waitFor(() => expect(screen.getByText('Current pack: Kite 4-369')).toBeTruthy());
  await press('Use Whole-tone ovals');
  await waitFor(() => expect(screen.getByText('Current pack: Whole-tone ovals')).toBeTruthy());
  // The field is for addresses: a file's pack leaves it as it was.
  expect(field().props.value).toBe(KITE.url);

  await press('Remove Whole-tone ovals');
  await waitFor(() => expect(screen.getByText('Current pack: Oval-4-369')).toBeTruthy());
  expect(screen.queryByText('Your packs')).toBeNull();
  expect(fetchMock).not.toHaveBeenCalled();
});

test('a manifest and its config chosen together are opened; a pack loaded by URL is listed with its URL', async () => {
  await clearOwn();
  await render(<PackScreen />);
  picks({ 'manifest.json': { ...kiteManifest, name: 'My pack' }, 'kite-4-369-config.json': kiteConfig });
  await press('Open a file');
  await waitFor(() => expect(screen.getByText('Current pack: My pack')).toBeTruthy());
  await fireEvent.changeText(field(), LOCAL);
  await press('Load');
  await waitFor(() => expect(screen.getByText('Current pack: Kite served locally')).toBeTruthy());
  const [first, second] = screen.getAllByTestId('own-pack');
  expect(within(first).getByText('manifest.json')).toBeTruthy();
  expect(within(second).getByText(LOCAL)).toBeTruthy();
  await clearOwn();
});

test('with a pack from a file in use the screen opens with no URL in the field', async () => {
  await act(() => packs.openFiles([{ name: 'a.json', read: async () => JSON.stringify(ovals) }]));
  await render(<PackScreen />);
  expect(field().props.value).toBe('');
  await clearOwn();
});

test('a refused file says why under the button and leaves the pack in use, until another is chosen', async () => {
  await clearOwn();
  await render(<PackScreen />);
  picks({ 'shopping.json': { eggs: 6 } });
  await press('Open a file');
  await waitFor(() => expect(screen.getByTestId('file-error')).toHaveTextContent('Could not open shopping.json: version: is missing'));
  expect(screen.getByText('Current pack: Oval-4-369')).toBeTruthy();
  expect(screen.queryByTestId('pack-error')).toBeNull();
  await press('Use Kite 4-369');
  await waitFor(() => expect(screen.queryByTestId('file-error')).toBeNull());
  await clearOwn();
});

test('a .json the phone opened the trainer with is opened as the screen shows, once, and its address cleared; a bad one is refused', async () => {
  await clearOwn();
  const uri = 'content://com.android.externalstorage.documents/document/primary%3ADownload%2Fwhole-tone-ovals.json';
  mockRead.mockResolvedValue(JSON.stringify(ovals));
  mockParams = { file: uri };
  const { unmount } = await render(<PackScreen />);
  await waitFor(() => expect(screen.getByText('Current pack: Whole-tone ovals')).toBeTruthy());
  expect(screen.getByText('whole-tone-ovals.json, opened from a file')).toBeTruthy();
  expect(mockRead.mock.calls).toEqual([[uri]]);
  expect(router.setParams).toHaveBeenCalledWith({ file: undefined });
  await unmount();

  mockRead.mockRejectedValue(new Error('java.lang.SecurityException'));
  await render(<PackScreen />);
  await waitFor(() => expect(screen.getByTestId('file-error')).toHaveTextContent('Could not open whole-tone-ovals.json: could not be read: the phone did not let the trainer read it. Choose it here, with Open a file'));
  expect(screen.getByText('Current pack: Whole-tone ovals')).toBeTruthy();
  mockParams = {};
  await clearOwn();
});

test('the pack in use, bundled or the learner\'s own, is blue with white words and selected, no other is, and it moves with a choice', async () => {
  await clearOwn();
  await act(() => packs.openFiles([{ name: 'whole-tone-ovals.json', read: async () => JSON.stringify(ovals) }]));
  await render(<PackScreen />);
  const inUse = async (name: string) => {
    await waitFor(() => expect(screen.getByText(`Current pack: ${name}`)).toBeTruthy());
    for (const use of screen.getAllByRole('button', { name: /^Use / })) {
      const words = within(use).getByText(/^Use /);
      const chosen = words.props.children === `Use ${name}`;
      expect(use.props.accessibilityState.selected).toBe(chosen);
      expect(StyleSheet.flatten(use.props.style).backgroundColor).toBe(chosen ? '#1e88e5' : '#e8e8e8');
      expect(StyleSheet.flatten(words.props.style).color).toBe(chosen ? '#ffffff' : undefined);
    }
  };
  await inUse('Whole-tone ovals');
  await press('Use Heart-4-369');
  await inUse('Heart-4-369');
  await press('Use Whole-tone ovals');
  await inUse('Whole-tone ovals');
  await press('Remove Whole-tone ovals');
  await inUse('Oval-4-369');
  // The other buttons are no options, so none is said to be selected or not.
  expect(screen.getByRole('button', { name: 'Open a file' }).props.accessibilityState.selected).toBeUndefined();
});
