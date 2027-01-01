import { loadManifest, loadNotation, PackError, type Pack } from '@cnt/core';
import kiteConfig from '@cnt/core/fixtures/packs/kite-4-369/kite-4-369-config.json';
import kiteManifest from '@cnt/core/fixtures/packs/kite-4-369/manifest.json';

import { BUNDLED_PACK, BUNDLED_PACKS, PACK_URLS, packStore } from '../src/pack/packStore';
import type { KeyValueStorage } from '../src/settings/settingsStore';

const LOCAL = 'http://localhost:8080/kite-4-369/';
/** The nine packs' ids and names, in the order they are offered. */
const IDS = [
  'oval-4-369',
  'oval-3-369',
  'oval-2-3579',
  'oval-3-3579',
  'oval-3-48',
  'oval-4-48',
  'kite-4-369',
  'heart-4-369',
  'para-3-3579',
];
const NAMES = [
  'Oval-4-369',
  'Oval-3-369',
  'Oval-2-3579',
  'Oval-3-3579',
  'Oval-3-48',
  'Oval-4-48',
  'Kite 4-369',
  'Heart-4-369',
  'Para-3-3579',
];
const KITE = BUNDLED_PACKS.find((p) => p.manifest.id === 'kite-4-369')!;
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

/** A storage whose kept pack is not read until `resolve` gives it; nothing else is kept. */
function slowStorage() {
  let resolve!: (text: string | null) => void;
  const pack = new Promise<string | null>((r) => (resolve = r));
  const storage: KeyValueStorage = { getItem: async (key) => (key === 'pack' ? pack : null), setItem: async () => {} };
  return { storage, resolve };
}

/** A picked file holding `content`: text as it is, anything else as JSON. */
const file = (name: string, content: unknown) => ({
  name,
  read: jest.fn(async () => (typeof content === 'string' ? content : JSON.stringify(content))),
});
/** The Kite config under another label, as the Configurator saves it. */
const labelled = (notationLabel: string, description = '') => ({ ...kiteConfig, meta: { notationLabel, description } });
const ownNames = (store: ReturnType<typeof packStore>) => store.get().own.map((p) => p.manifest.name);

beforeEach(() => load.mockClear());

test("the pack screen offers the nine packs on the trainer's site and the local one", () => {
  expect(PACK_URLS.map((p) => p.name)).toEqual([...NAMES, 'Local Kite']);
  expect(PACK_URLS.slice(0, 9).map((p) => p.url)).toEqual(IDS.map((id) => `${TRAINER_SITE}${id}/`));
  expect(PACK_URLS[9].url).toBe(LOCAL);
});

test('the store starts on the bundled Oval-4-369 pack', () => {
  const store = packStore(fakeStorage().storage, load);
  expect(store.get()).toEqual({ pack: BUNDLED_PACK, own: [], error: null, fileError: null, loading: false });
  expect(BUNDLED_PACK.manifest.id).toBe('oval-4-369');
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
  expect(restarted.get().pack.notation).toEqual(KITE.notation);
  expect(load).toHaveBeenCalledTimes(1);
});

test('a restore that a load overtakes leaves the loaded pack current', async () => {
  const kept = JSON.stringify({ url: 'https://elsewhere.test/kite/', manifest: kiteManifest, config: kiteConfig });
  const { storage, resolve } = slowStorage();
  const store = packStore(storage, load);
  const restoring = store.restore();
  await store.load(LOCAL);
  resolve(kept);
  await restoring;
  expect(store.get().pack.url).toBe(LOCAL);
});

test('the app bundles the nine packs in their order, Oval-4-369 the default', () => {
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
  expect(restarted.get().pack).toBe(BUNDLED_PACK);
  expect(restarted.get().pack.manifest.name).toBe('Oval-4-369');
});

test("a kept Oval-4-48 with an earlier version's heads restores with the app's own, and one opened from a file keeps its heads", async () => {
  const oval = BUNDLED_PACKS.find((p) => p.manifest.id === 'oval-4-48')!;
  // The heads as wide as before session 150: 6 semitones, 4.25 tall.
  const old = structuredClone(oval.config) as { shapes: Record<string, { naturalWidth: number }> };
  for (const shape of Object.values(old.shapes)) shape.naturalWidth *= 6 / 4.25;
  const { storage, items } = fakeStorage();
  items.pack = JSON.stringify({ url: oval.url, manifest: oval.manifest, config: old });
  const updated = packStore(storage, load);
  await updated.restore();
  expect(updated.get().pack).toBe(oval);
  expect(updated.get().own).toEqual([]);

  await updated.openFiles([file('old.json', old)]);
  const restarted = packStore(storage, load);
  await restarted.restore();
  expect(restarted.get().pack.notation).toEqual(loadNotation(old));
  expect(restarted.get().pack.notation).not.toEqual(oval.notation);
});

test("a choice of Kite kept under its old platform URL is still restored, as it was kept", async () => {
  const { storage, items } = fakeStorage();
  items.pack = JSON.stringify({ url: `${OLD_SITE}kite-4-369/`, manifest: kiteManifest, config: kiteConfig });
  const restarted = packStore(storage, load);
  await restarted.restore();
  expect(restarted.get().pack.url).toBe(`${OLD_SITE}kite-4-369/`);
  expect(restarted.get().pack.manifest.id).toBe('kite-4-369');
  expect(restarted.get().pack.notation).toEqual(KITE.notation);
  expect(load).not.toHaveBeenCalled();
});

test('choosing a bundled pack makes it current and keeps it, with no fetch, and a restart restores it', async () => {
  const { storage } = fakeStorage();
  const store = packStore(storage, load);
  await store.load(BAD);
  await store.choose(BUNDLED_PACKS[2]);
  expect(store.get()).toEqual({ pack: BUNDLED_PACKS[2], own: [], error: null, fileError: null, loading: false });
  expect(load).toHaveBeenCalledTimes(1);
  const restarted = packStore(storage, load);
  await restarted.restore();
  expect(restarted.get().pack.manifest.id).toBe('oval-2-3579');
  expect(restarted.get().pack.notation).toEqual(BUNDLED_PACKS[2].notation);
});

test('a kept choice of Kite 4-369 is restored over the Oval-4-369 default', async () => {
  const { storage } = fakeStorage();
  await packStore(storage, load).choose(KITE);
  const restarted = packStore(storage, load);
  expect(restarted.get().pack).toBe(BUNDLED_PACK);
  await restarted.restore();
  expect(restarted.get().pack.manifest.id).toBe('kite-4-369');
  expect(restarted.get().pack.notation).toEqual(KITE.notation);
});

test('a restore that a choice overtakes leaves the chosen pack current', async () => {
  const kept = JSON.stringify({ url: LOCAL, manifest: kiteManifest, config: kiteConfig });
  const { storage, resolve } = slowStorage();
  const store = packStore(storage, load);
  const restoring = store.restore();
  await store.choose(BUNDLED_PACKS[2]);
  resolve(kept);
  await restoring;
  expect(store.get().pack).toBe(BUNDLED_PACKS[2]);
});

test('a restart with nothing kept, or a kept pack that no longer loads, stays on the bundled Oval-4-369', async () => {
  const empty = packStore(fakeStorage().storage, load);
  await empty.restore();
  expect(empty.get().pack).toBe(BUNDLED_PACK);
  expect(empty.get().pack.manifest.name).toBe('Oval-4-369');

  const { storage, items } = fakeStorage();
  items.pack = JSON.stringify({ url: LOCAL, manifest: { packVersion: 2 }, config: kiteConfig });
  const broken = packStore(storage, load);
  await broken.restore();
  expect(broken.get().pack).toBe(BUNDLED_PACK);
});

test('a config opened from a file is current at once, and a restart finds it with no fetch', async () => {
  const { storage } = fakeStorage();
  const store = packStore(storage, load, async () => [file('whole-tone-ovals.json', labelled('Whole-tone ovals'))]);
  await store.openFile();
  expect(store.get()).toMatchObject({ error: null, fileError: null, pack: { file: 'whole-tone-ovals.json' } });
  expect(store.get().pack.manifest.name).toBe('Whole-tone ovals');
  expect(store.get().own).toEqual([store.get().pack]);

  const restarted = packStore(storage, load);
  await restarted.restore();
  expect(restarted.get()).toEqual(store.get());
  expect(load).not.toHaveBeenCalled();
});

test('a config with no label is named after its file', async () => {
  const store = packStore(fakeStorage().storage, load);
  await store.openFiles([file('My kites.json', { ...kiteConfig, meta: undefined })]);
  expect(store.get().pack.manifest.name).toBe('My kites');
});

test('a manifest.json opens with the config it names', async () => {
  const store = packStore(fakeStorage().storage, load);
  await store.openFiles([file('kite-4-369-config.json', kiteConfig), file('manifest.json', { ...kiteManifest, name: 'My pack' })]);
  expect(store.get().fileError).toBeNull();
  expect(store.get().pack).toMatchObject({ file: 'manifest.json', manifest: { id: 'kite-4-369', name: 'My pack' } });
  expect(ownNames(store)).toEqual(['My pack']);
});

test('a refused file says why and leaves the current pack, and keeps nothing; the next good pack clears it', async () => {
  const { storage, items } = fakeStorage();
  const store = packStore(storage, load);
  await store.load(BAD);
  const film = file('film.mp4', 'x');
  const unreadable = { name: 'gone.json', read: async () => Promise.reject(new Error('no such file')) };
  for (const [files, words] of [
    [[file('shopping.json', {})], 'shopping.json: version: is missing'],
    [[file('notes.json', 'eggs')], 'notes.json: is not JSON'],
    [[film], 'film.mp4: is not a .json file'],
    [[file('manifest.json', kiteManifest)], 'manifest.json: choose it together with kite-4-369-config.json, the config it names'],
    [[unreadable], 'gone.json: could not be read: no such file'],
  ] as const) {
    await store.openFiles(files);
    expect(store.get()).toEqual({ pack: BUNDLED_PACK, own: [], error: null, fileError: words, loading: false });
  }
  expect(film.read).not.toHaveBeenCalled();
  expect(items).toEqual({});
  await store.load(BAD);
  expect(store.get().fileError).toBeNull();
  await store.openFiles([file('notes.json', 'eggs')]);
  await store.choose(BUNDLED_PACKS[1]);
  expect(store.get().fileError).toBeNull();
});

test('a cancelled pick changes nothing, and a picker that fails says so', async () => {
  const cancelled = packStore(fakeStorage().storage, load);
  const before = cancelled.get();
  await cancelled.openFile();
  expect(cancelled.get()).toBe(before);
  const broken = packStore(fakeStorage().storage, load, async () => Promise.reject(new Error('no picker')));
  await broken.openFile();
  expect(broken.get()).toMatchObject({ pack: BUNDLED_PACK, fileError: 'the file: no picker' });
});

test('packs opened and loaded are listed in order, one opened again replaces itself, and a bundled one is not listed', async () => {
  const { storage } = fakeStorage();
  const store = packStore(storage, load);
  await store.openFiles([file('a.json', labelled('A', 'first'))]);
  await store.load(LOCAL);
  await store.choose(BUNDLED_PACKS[3]);
  await store.openFiles([file('a (1).json', labelled('A', 'second'))]);
  await store.load(LOCAL);
  expect(ownNames(store)).toEqual(['A', 'Kite from the URL']);
  expect(store.get().own[0]).toMatchObject({ file: 'a (1).json', manifest: { description: 'second' } });

  await store.choose(BUNDLED_PACKS[3]);
  const restarted = packStore(storage, load);
  await restarted.restore();
  expect(ownNames(restarted)).toEqual(['A', 'Kite from the URL']);
  expect(restarted.get().pack.manifest.id).toBe('oval-3-3579');
});

test('removing the current pack puts the bundled Oval-4-369 in its place; removing another leaves the current one', async () => {
  const { storage } = fakeStorage();
  const store = packStore(storage, load);
  await store.openFiles([file('a.json', labelled('A'))]);
  await store.openFiles([file('b.json', labelled('B'))]);
  const [a, b] = store.get().own;
  await store.remove(a);
  expect(store.get().pack).toBe(b);
  expect(ownNames(store)).toEqual(['B']);
  await store.remove(b);
  expect(store.get().pack).toBe(BUNDLED_PACK);

  const restarted = packStore(storage, load);
  await restarted.restore();
  expect(restarted.get().own).toEqual([]);
  expect(restarted.get().pack.manifest.id).toBe('oval-4-369');
});

test('a pack an earlier version kept joins the list, and stays there when another is chosen', async () => {
  const { storage, items } = fakeStorage();
  items.pack = JSON.stringify({ url: LOCAL, manifest: kiteManifest, config: kiteConfig });
  const upgraded = packStore(storage, load);
  await upgraded.restore();
  expect(upgraded.get().own.map((p) => p.url)).toEqual([LOCAL]);
  expect(upgraded.get().pack.url).toBe(LOCAL);
  await upgraded.choose(BUNDLED_PACKS[1]);
  const restarted = packStore(storage, load);
  await restarted.restore();
  expect(restarted.get().own.map((p) => p.url)).toEqual([LOCAL]);
});

test('a file opened before the restore is done loses none of the kept packs', async () => {
  const { storage } = fakeStorage();
  await packStore(storage, load).openFiles([file('a.json', labelled('A'))]);
  const store = packStore(storage, load);
  await Promise.all([store.restore(), store.openFiles([file('b.json', labelled('B'))])]);
  expect(ownNames(store)).toEqual(['A', 'B']);
  expect(store.get().pack.manifest.name).toBe('B');
  const restarted = packStore(storage, load);
  await restarted.restore();
  expect(ownNames(restarted)).toEqual(['A', 'B']);
});

test('a kept pack that no longer loads is left out, and the others stay', async () => {
  const { storage, items } = fakeStorage();
  const store = packStore(storage, load);
  await store.openFiles([file('a.json', labelled('A'))]);
  items.ownPacks = JSON.stringify([{ url: 'file:Broken', manifest: {}, config: {} }, null, ...JSON.parse(items.ownPacks)]);
  const restarted = packStore(storage, load);
  await restarted.restore();
  expect(ownNames(restarted)).toEqual(['A']);
});
