import { loadManifest, loadNotation, PackError, type Pack } from '@cnt/core';
import kiteConfig from '@cnt/core/fixtures/packs/kite-4-369/kite-4-369-config.json';
import kiteManifest from '@cnt/core/fixtures/packs/kite-4-369/manifest.json';

import { BUNDLED_PACK, BUNDLED_PACKS, PACK_URLS, packStore } from '../src/pack/packStore';
import type { KeyValueStorage } from '../src/settings/settingsStore';

const LOCAL = 'http://localhost:8080/kite-4-369/';
/** The nine packs' ids and names, in the order they are offered. */
const IDS = [
  'kite-4-369',
  'oval-4-369',
  'oval-3-369',
  'oval-2-3579',
  'oval-3-3579',
  'oval-3-48',
  'oval-4-48',
  'heart-4-369',
  'para-3-3579',
];
const NAMES = [
  'Kite 4-369',
  'Oval-4-369',
  'Oval-3-369',
  'Oval-2-3579',
  'Oval-3-3579',
  'Oval-3-48',
  'Oval-4-48',
  'Heart-4-369',
  'Para-3-3579',
];
const BAD = 'http://localhost:8080/missing/';
const TRAINER_SITE = 'https://notationtrainer.darndestdabbler.org/packs/';
/** Where the packs were suggested before they moved to the trainer's site. */
const OLD_SITE = 'https://darndestdabbler.github.io/chromatic-music-notation-exploration-platform/packs/';

/** The Kite pack as if loaded from `url`, under another name so it can be told from the bundled one. */
const kiteAt = (url: string): Pack => ({
  url,
  manifest: { ...loadManifest(kiteManifest), name: 'Kite from the URL' },
  config: kiteConfig,
  notation: loadNotation(kiteConfig),
});

/** A fake loader: LOCAL loads, anything else fails as the core does for a 404. */
const load = jest.fn(async (url: string) => {
  if (url === LOCAL) return kiteAt(url);
  throw new PackError(`${url}manifest.json`, 'could not be fetched: status 404');
});

function fakeStorage() {
  const items: Record<string, string> = {};
  const storage: KeyValueStorage = {
    getItem: async (key) => items[key] ?? null,
    setItem: async (key, value) => void (items[key] = value),
  };
  return { storage, items };
}

beforeEach(() => load.mockClear());

test("the pack screen offers the nine packs on the trainer's site and the local one", () => {
  expect(PACK_URLS.map((p) => p.name)).toEqual([...NAMES, 'Local Kite']);
  expect(PACK_URLS.slice(0, 9).map((p) => p.url)).toEqual(IDS.map((id) => `${TRAINER_SITE}${id}/`));
  expect(PACK_URLS[9].url).toBe(LOCAL);
});

test('the store starts on the bundled Kite 4-369 pack', () => {
  const store = packStore(fakeStorage().storage, load);
  expect(store.get()).toEqual({ pack: BUNDLED_PACK, error: null, loading: false });
  expect(BUNDLED_PACK.manifest.id).toBe('kite-4-369');
});

test('a good URL becomes the current pack and is kept', async () => {
  const { storage, items } = fakeStorage();
  const store = packStore(storage, load);
  const listener = jest.fn();
  store.subscribe(listener);
  const loading = store.load(` ${LOCAL} `);
  expect(store.get().loading).toBe(true);
  await loading;
  expect(load).toHaveBeenCalledWith(LOCAL);
  expect(store.get()).toMatchObject({ error: null, loading: false, pack: { url: LOCAL } });
  expect(store.get().pack.manifest.name).toBe('Kite from the URL');
  expect(JSON.parse(items.pack)).toMatchObject({ url: LOCAL, manifest: { name: 'Kite from the URL' } });
  expect(listener).toHaveBeenCalled();
});

test('a bad URL keeps the last good pack and shows the core\'s error, until a good one loads', async () => {
  const store = packStore(fakeStorage().storage, load);
  await store.load(LOCAL);
  const good = store.get().pack;
  await store.load(BAD);
  expect(store.get().pack).toBe(good);
  expect(store.get().error).toBe(`${BAD}manifest.json: could not be fetched: status 404`);
  expect(store.get().loading).toBe(false);
  await store.load(LOCAL);
  expect(store.get().error).toBeNull();
});

test('a bad URL keeps nothing', async () => {
  const { storage, items } = fakeStorage();
  await packStore(storage, load).load(BAD);
  expect(items.pack).toBeUndefined();
});

test('a restart restores the kept pack', async () => {
  const { storage } = fakeStorage();
  await packStore(storage, load).load(LOCAL);
  const restarted = packStore(storage, load);
  expect(restarted.get().pack).toBe(BUNDLED_PACK);
  await restarted.restore();
  expect(restarted.get().pack.url).toBe(LOCAL);
  expect(restarted.get().pack.manifest.name).toBe('Kite from the URL');
  expect(restarted.get().pack.notation).toEqual(BUNDLED_PACKS[0].notation);
  expect(load).toHaveBeenCalledTimes(1);
});

test('a restore that a load overtakes leaves the loaded pack current', async () => {
  const kept = JSON.stringify({ url: 'https://elsewhere.test/kite/', manifest: kiteManifest, config: kiteConfig });
  let resolve!: (text: string | null) => void;
  const storage: KeyValueStorage = { getItem: () => new Promise((r) => (resolve = r)), setItem: async () => {} };
  const store = packStore(storage, load);
  const restoring = store.restore();
  await store.load(LOCAL);
  resolve(kept);
  await restoring;
  expect(store.get().pack.url).toBe(LOCAL);
});

test('the app bundles the nine packs in their order, Kite 4-369 the default', () => {
  expect(BUNDLED_PACKS.map((p) => p.manifest.name)).toEqual(NAMES);
  expect(BUNDLED_PACKS.map((p) => p.manifest.id)).toEqual(IDS);
  expect(BUNDLED_PACKS.map((p) => p.url)).toEqual(PACK_URLS.slice(0, 9).map((p) => p.url));
  expect(BUNDLED_PACKS.every((p) => p.url.startsWith(TRAINER_SITE) && p.manifest.homepage === p.url)).toBe(true);
  expect(BUNDLED_PACK).toBe(BUNDLED_PACKS[0]);
});

test('a choice kept under the old name 45deg-369 restores as the bundled Oval-4-369', async () => {
  const { storage, items } = fakeStorage();
  items.pack = JSON.stringify({
    url: `${OLD_SITE}45deg-369/`,
    manifest: { ...loadManifest(kiteManifest), id: '45deg-369', name: '45deg-369' },
    config: kiteConfig,
  });
  const restarted = packStore(storage, load);
  await restarted.restore();
  expect(restarted.get().pack).toBe(BUNDLED_PACKS[1]);
  expect(restarted.get().pack.manifest.name).toBe('Oval-4-369');
});

test("a choice of Kite kept under its old platform URL is still restored, as it was kept", async () => {
  const { storage, items } = fakeStorage();
  items.pack = JSON.stringify({ url: `${OLD_SITE}kite-4-369/`, manifest: kiteManifest, config: kiteConfig });
  const restarted = packStore(storage, load);
  await restarted.restore();
  expect(restarted.get().pack.url).toBe(`${OLD_SITE}kite-4-369/`);
  expect(restarted.get().pack.manifest.id).toBe('kite-4-369');
  expect(restarted.get().pack.notation).toEqual(BUNDLED_PACKS[0].notation);
  expect(load).not.toHaveBeenCalled();
});

test('choosing a bundled pack makes it current and keeps it, with no fetch, and a restart restores it', async () => {
  const { storage } = fakeStorage();
  const store = packStore(storage, load);
  await store.load(BAD);
  await store.choose(BUNDLED_PACKS[2]);
  expect(store.get()).toEqual({ pack: BUNDLED_PACKS[2], error: null, loading: false });
  expect(load).toHaveBeenCalledTimes(1);
  const restarted = packStore(storage, load);
  await restarted.restore();
  expect(restarted.get().pack.manifest.id).toBe('oval-3-369');
  expect(restarted.get().pack.notation).toEqual(BUNDLED_PACKS[2].notation);
});

test('a kept choice of Oval-4-369 is restored over the Kite 4-369 default', async () => {
  const { storage } = fakeStorage();
  await packStore(storage, load).choose(BUNDLED_PACKS[1]);
  const restarted = packStore(storage, load);
  expect(restarted.get().pack).toBe(BUNDLED_PACK);
  await restarted.restore();
  expect(restarted.get().pack.manifest.id).toBe('oval-4-369');
  expect(restarted.get().pack.notation).toEqual(BUNDLED_PACKS[1].notation);
});

test('a restore that a choice overtakes leaves the chosen pack current', async () => {
  const kept = JSON.stringify({ url: LOCAL, manifest: kiteManifest, config: kiteConfig });
  let resolve!: (text: string | null) => void;
  const storage: KeyValueStorage = { getItem: () => new Promise((r) => (resolve = r)), setItem: async () => {} };
  const store = packStore(storage, load);
  const restoring = store.restore();
  await store.choose(BUNDLED_PACKS[2]);
  resolve(kept);
  await restoring;
  expect(store.get().pack).toBe(BUNDLED_PACKS[2]);
});

test('a restart with nothing kept, or a kept pack that no longer loads, stays on the bundled Kite 4-369', async () => {
  const empty = packStore(fakeStorage().storage, load);
  await empty.restore();
  expect(empty.get().pack).toBe(BUNDLED_PACK);
  expect(empty.get().pack.manifest.name).toBe('Kite 4-369');

  const { storage, items } = fakeStorage();
  items.pack = JSON.stringify({ url: LOCAL, manifest: { packVersion: 2 }, config: kiteConfig });
  const broken = packStore(storage, load);
  await broken.restore();
  expect(broken.get().pack).toBe(BUNDLED_PACK);
});
