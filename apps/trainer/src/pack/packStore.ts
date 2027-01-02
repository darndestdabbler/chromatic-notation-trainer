import AsyncStorage from '@react-native-async-storage/async-storage';
import { loadManifest, loadNotation, packFromFiles, packLoader, type Pack } from '@cnt/core';
import kiteConfig from '@cnt/core/fixtures/packs/kite-4-369/kite-4-369-config.json';
import kiteManifest from '@cnt/core/fixtures/packs/kite-4-369/manifest.json';
import oval4369Config from '@cnt/core/fixtures/packs/oval-4-369/oval-4-369-config.json';
import oval4369Manifest from '@cnt/core/fixtures/packs/oval-4-369/manifest.json';
import oval3369Config from '@cnt/core/fixtures/packs/oval-3-369/oval-3-369-config.json';
import oval3369Manifest from '@cnt/core/fixtures/packs/oval-3-369/manifest.json';
import oval23579Config from '@cnt/core/fixtures/packs/oval-2-3579/oval-2-3579-config.json';
import oval23579Manifest from '@cnt/core/fixtures/packs/oval-2-3579/manifest.json';
import oval33579Config from '@cnt/core/fixtures/packs/oval-3-3579/oval-3-3579-config.json';
import oval33579Manifest from '@cnt/core/fixtures/packs/oval-3-3579/manifest.json';
import oval348Config from '@cnt/core/fixtures/packs/oval-3-48/oval-3-48-config.json';
import oval348Manifest from '@cnt/core/fixtures/packs/oval-3-48/manifest.json';
import oval448Config from '@cnt/core/fixtures/packs/oval-4-48/oval-4-48-config.json';
import oval448Manifest from '@cnt/core/fixtures/packs/oval-4-48/manifest.json';
import heart4369Config from '@cnt/core/fixtures/packs/heart-4-369/heart-4-369-config.json';
import heart4369Manifest from '@cnt/core/fixtures/packs/heart-4-369/manifest.json';
import para33579Config from '@cnt/core/fixtures/packs/para-3-3579/para-3-3579-config.json';
import para33579Manifest from '@cnt/core/fixtures/packs/para-3-3579/manifest.json';
import { useSyncExternalStore } from 'react';

import { pickFiles, type PickedFile } from '@/files/pickFiles';
import type { KeyValueStorage } from '@/settings/settingsStore';

const SITE = 'https://notationtrainer.darndestdabbler.org/packs/';

/** The packs the pack screen offers: the nine on the trainer's site, and the one tools/serve-packs.mjs serves. */
export const PACK_URLS = [
  { name: 'Oval-4-369', url: `${SITE}oval-4-369/` },
  { name: 'Oval-3-369', url: `${SITE}oval-3-369/` },
  { name: 'Oval-2-3579', url: `${SITE}oval-2-3579/` },
  { name: 'Oval-3-3579', url: `${SITE}oval-3-3579/` },
  { name: 'Oval-3-48', url: `${SITE}oval-3-48/` },
  { name: 'Oval-4-48', url: `${SITE}oval-4-48/` },
  { name: 'Kite 4-369', url: `${SITE}kite-4-369/` },
  { name: 'Heart-4-369', url: `${SITE}heart-4-369/` },
  { name: 'Para-3-3579', url: `${SITE}para-3-3579/` },
  { name: 'Local Kite', url: 'http://localhost:8080/kite-4-369/' },
] as const;

const bundled = (url: string, manifest: unknown, config: unknown): Pack => ({
  url,
  manifest: loadManifest(manifest),
  config,
  notation: loadNotation(config),
});

/** The packs bundled with the app, to choose between with no network: the nine on the trainer's site, in their order. */
export const BUNDLED_PACKS: readonly Pack[] = [
  bundled(PACK_URLS[0].url, oval4369Manifest, oval4369Config),
  bundled(PACK_URLS[1].url, oval3369Manifest, oval3369Config),
  bundled(PACK_URLS[2].url, oval23579Manifest, oval23579Config),
  bundled(PACK_URLS[3].url, oval33579Manifest, oval33579Config),
  bundled(PACK_URLS[4].url, oval348Manifest, oval348Config),
  bundled(PACK_URLS[5].url, oval448Manifest, oval448Config),
  bundled(PACK_URLS[6].url, kiteManifest, kiteConfig),
  bundled(PACK_URLS[7].url, heart4369Manifest, heart4369Config),
  bundled(PACK_URLS[8].url, para33579Manifest, para33579Config),
];

/** The bundled Oval-4-369 pack, current until another is loaded, chosen or restored. */
export const BUNDLED_PACK = BUNDLED_PACKS[0];

export interface PackState {
  /** The last good pack. */
  pack: Pack;
  /** The learner's own packs, opened from a file or loaded by URL, in the order they first came; no bundled one. */
  own: readonly Pack[];
  /** The core's error for the last URL that failed to load, until a pack is opened, loaded or chosen. */
  error: string | null;
  /** The last file refused, its name and then why, until a pack is opened, loaded or chosen. */
  fileError: string | null;
  loading: boolean;
}

const KEY = 'pack';
const OWN_KEY = 'ownPacks';

const isBundled = ({ url }: Pack) => BUNDLED_PACKS.some((p) => p.url === url);

/** What is kept of a pack: all but the notation, which the core reads again from the config. */
const kept = ({ url, file, manifest, config }: Pack) => ({ url, file, manifest, config });

/** A kept pack read back through the core. Throws if it no longer loads. */
const reread = ({ url, file, manifest, config }: ReturnType<typeof kept>): Pack => ({
  url,
  ...(file === undefined ? {} : { file }),
  manifest: loadManifest(manifest),
  config,
  notation: loadNotation(config),
});

/** The kept list of the learner's own packs, without any that no longer loads; null if none was ever kept. */
function readOwn(text: string | null): Pack[] | null {
  if (!text) return null;
  try {
    return (JSON.parse(text) as ReturnType<typeof kept>[]).flatMap((entry) => {
      try {
        return [reread(entry)];
      } catch {
        return [];
      }
    });
  } catch {
    return null;
  }
}

/** `own` with `pack` in the place of the one it replaces, or at the end. */
const withPack = (own: readonly Pack[], pack: Pack): readonly Pack[] =>
  own.some((p) => p.url === pack.url) ? own.map((p) => (p.url === pack.url ? pack : p)) : [...own, pack];

/**
 * A kept pack read back through the core, or undefined if it no longer
 * loads. One kept under 45deg-369, Oval-4-369's old name, is Oval-4-369. A
 * bundled one is the app's own copy, not the one kept, which may be older.
 */
function readPack(text: string | null): Pack | undefined {
  if (!text) return undefined;
  try {
    const entry = JSON.parse(text);
    if (entry.manifest?.id === '45deg-369') return BUNDLED_PACKS.find((p) => p.manifest.id === 'oval-4-369');
    return BUNDLED_PACKS.find((p) => p.url === entry.url) ?? reread(entry);
  } catch {
    return undefined;
  }
}

/**
 * The current pack and the learner's own ones, kept in `storage`. A pack is
 * loaded through `load`, opened from the files `pick` gives, or chosen from
 * those in hand: the bundled Oval-4-369 pack is current until `restore` reads
 * a kept one. A URL that fails to load, or a file that is refused, leaves the
 * last good pack current and holds the core's error.
 */
export function packStore(
  storage: KeyValueStorage,
  load: (url: string) => Promise<Pack>,
  pick: () => Promise<PickedFile[]> = async () => [],
) {
  let current: PackState = { pack: BUNDLED_PACK, own: [], error: null, fileError: null, loading: false };
  /** Counts the loads, opens, choices and removals, so a restore that one overtook does not undo it. */
  let loads = 0;
  /** What was done to the learner's own packs before the kept list was read, to be done to that list too. */
  let edits: ((own: readonly Pack[]) => readonly Pack[])[] = [];
  let reading: Promise<boolean> | undefined;
  const listeners = new Set<() => void>();
  const set = (next: PackState) => {
    current = next;
    listeners.forEach((listener) => listener());
  };
  /** Reads the kept list of the learner's own packs, once; whether there was one. */
  const readList = () =>
    (reading ??= (async () => {
      let own: readonly Pack[] | null = null;
      try {
        own = readOwn(await storage.getItem(OWN_KEY));
      } catch {}
      set({ ...current, own: edits.reduce((list, edit) => edit(list), own ?? []) });
      edits = [];
      return own !== null;
    })());
  const edited = (edit: (own: readonly Pack[]) => readonly Pack[]) => {
    edits.push(edit);
    return edit(current.own);
  };
  /** Keeps the current pack and the learner's own, once the kept list is read, so none of it is lost. */
  const keep = async () => {
    await readList();
    try {
      await storage.setItem(OWN_KEY, JSON.stringify(current.own.map(kept)));
    } catch {}
    try {
      await storage.setItem(KEY, JSON.stringify(kept(current.pack)));
    } catch {}
  };
  /** Makes a good pack current and keeps it, among the learner's own unless it is a bundled one. */
  const use = async (pack: Pack) => {
    const own = isBundled(pack) ? current.own : edited((list) => withPack(list, pack));
    set({ pack, own, error: null, fileError: null, loading: false });
    await keep();
  };
  /** Opens a notation from files: a config alone, or a manifest.json and its config. */
  const openFiles = async (files: readonly PickedFile[]) => {
    loads++;
    let pack: Pack;
    try {
      const read = files.map(async ({ name, read }) => {
        // Not read: on the phone any file can be chosen, and one may be a film.
        if (!/\.json$/i.test(name)) return { name, text: '' };
        try {
          return { name, text: await read() };
        } catch (error) {
          throw new Error(`${name}: could not be read: ${error instanceof Error ? error.message : String(error)}`);
        }
      });
      pack = packFromFiles(await Promise.all(read));
    } catch (error) {
      set({ ...current, error: null, fileError: error instanceof Error ? error.message : String(error) });
      return;
    }
    await use(pack);
  };
  return {
    get: () => current,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    /**
     * Reads back the learner's own packs, and makes the kept pack current, if there is one that still loads and no
     * load came first. Versions before the list kept only the current pack: one loaded by URL then joins the list.
     */
    async restore() {
      const before = loads;
      let pack: Pack | undefined;
      try {
        pack = readPack(await storage.getItem(KEY));
      } catch {}
      const listed = await readList();
      if (!pack) return;
      const overtaken = loads !== before;
      if (!overtaken) set({ ...current, pack });
      if (isBundled(pack) || current.own.some((p) => p.url === pack.url) || (overtaken && listed)) return;
      set({ ...current, own: [pack, ...current.own] });
      await keep();
    },
    /** Loads the pack at `url`; on success it becomes current and is kept. */
    async load(url: string) {
      loads++;
      set({ ...current, loading: true });
      let pack: Pack;
      try {
        pack = await load(url.trim());
      } catch (error) {
        set({ ...current, error: error instanceof Error ? error.message : String(error), fileError: null, loading: false });
        return;
      }
      await use(pack);
    },
    openFiles,
    /** Opens a notation from files the learner picks; a cancelled pick changes nothing. */
    async openFile() {
      let files: PickedFile[];
      try {
        files = await pick();
      } catch (error) {
        set({ ...current, error: null, fileError: `the file: ${error instanceof Error ? error.message : String(error)}` });
        return;
      }
      if (files.length) await openFiles(files);
    },
    /** Makes a pack already in hand (a bundled one, or the learner's own) current and keeps it, as a load does. */
    async choose(pack: Pack) {
      loads++;
      await use(pack);
    },
    /** Takes one of the learner's own packs off the device; if it was current, the bundled Oval-4-369 is. */
    async remove({ url }: Pack) {
      loads++;
      const own = edited((list) => list.filter((p) => p.url !== url));
      set({ ...current, own, pack: current.pack.url === url ? BUNDLED_PACK : current.pack });
      await keep();
    },
  };
}

/**
 * The app's packs, kept on the device and fetched with the platform's fetch: a loader for each load, so a pack
 * loaded again is fetched again and replaces the one kept.
 */
export const packs = packStore(
  AsyncStorage,
  (url) => packLoader((file) => fetch(file))(url),
  () => pickFiles('.json', true),
);

/** The current pack state, re-rendering when it changes. */
export function usePack(): PackState {
  return useSyncExternalStore(packs.subscribe, packs.get, packs.get);
}
