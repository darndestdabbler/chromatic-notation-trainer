import AsyncStorage from '@react-native-async-storage/async-storage';
import { loadManifest, loadNotation, packLoader, type Pack } from '@cnt/core';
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

import type { KeyValueStorage } from '@/settings/settingsStore';

const SITE = 'https://notationtrainer.darndestdabbler.org/packs/';

/** The packs the pack screen offers: the nine on the trainer's site, and the one tools/serve-packs.mjs serves. */
export const PACK_URLS = [
  { name: 'Kite 4-369', url: `${SITE}kite-4-369/` },
  { name: 'Oval-4-369', url: `${SITE}oval-4-369/` },
  { name: 'Oval-3-369', url: `${SITE}oval-3-369/` },
  { name: 'Oval-2-3579', url: `${SITE}oval-2-3579/` },
  { name: 'Oval-3-3579', url: `${SITE}oval-3-3579/` },
  { name: 'Oval-3-48', url: `${SITE}oval-3-48/` },
  { name: 'Oval-4-48', url: `${SITE}oval-4-48/` },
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
  bundled(PACK_URLS[0].url, kiteManifest, kiteConfig),
  bundled(PACK_URLS[1].url, oval4369Manifest, oval4369Config),
  bundled(PACK_URLS[2].url, oval3369Manifest, oval3369Config),
  bundled(PACK_URLS[3].url, oval23579Manifest, oval23579Config),
  bundled(PACK_URLS[4].url, oval33579Manifest, oval33579Config),
  bundled(PACK_URLS[5].url, oval348Manifest, oval348Config),
  bundled(PACK_URLS[6].url, oval448Manifest, oval448Config),
  bundled(PACK_URLS[7].url, heart4369Manifest, heart4369Config),
  bundled(PACK_URLS[8].url, para33579Manifest, para33579Config),
];

/** The bundled Kite 4-369 pack, current until another is loaded, chosen or restored. */
export const BUNDLED_PACK = BUNDLED_PACKS[0];

export interface PackState {
  /** The last good pack. */
  pack: Pack;
  /** The core's error for the last URL that failed to load, until another loads. */
  error: string | null;
  loading: boolean;
}

const KEY = 'pack';

/**
 * A kept pack read back through the core, or undefined if it no longer
 * loads. One kept under 45deg-369, Oval-4-369's old name, is Oval-4-369.
 */
function readPack(text: string | null): Pack | undefined {
  if (!text) return undefined;
  try {
    const { url, manifest, config } = JSON.parse(text);
    if (manifest?.id === '45deg-369') return BUNDLED_PACKS[1];
    return { url, manifest: loadManifest(manifest), config, notation: loadNotation(config) };
  } catch {
    return undefined;
  }
}

/**
 * The current pack, kept in `storage` and loaded through `load` or chosen
 * from the bundled ones: the bundled Kite 4-369 pack until `restore` reads a kept
 * one. A URL that fails to load leaves the last good pack current and holds
 * the core's error.
 */
export function packStore(storage: KeyValueStorage, load: (url: string) => Promise<Pack>) {
  let current: PackState = { pack: BUNDLED_PACK, error: null, loading: false };
  /** Counts the loads and choices, so a restore that one overtook does not undo it. */
  let loads = 0;
  const listeners = new Set<() => void>();
  const set = (next: PackState) => {
    current = next;
    listeners.forEach((listener) => listener());
  };
  /** Makes a good pack current and keeps it. */
  const use = async (pack: Pack) => {
    set({ pack, error: null, loading: false });
    try {
      await storage.setItem(KEY, JSON.stringify({ url: pack.url, manifest: pack.manifest, config: pack.config }));
    } catch {}
  };
  return {
    get: () => current,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    /** Makes the kept pack current, if there is one that still loads and no load came first. */
    async restore() {
      const before = loads;
      try {
        const pack = readPack(await storage.getItem(KEY));
        if (pack && loads === before) set({ ...current, pack });
      } catch {}
    },
    /** Loads the pack at `url`; on success it becomes current and is kept. */
    async load(url: string) {
      loads++;
      set({ ...current, loading: true });
      let pack: Pack;
      try {
        pack = await load(url.trim());
      } catch (error) {
        set({ ...current, error: error instanceof Error ? error.message : String(error), loading: false });
        return;
      }
      await use(pack);
    },
    /** Makes a pack already in hand (a bundled one) current and keeps it, as a load does. */
    async choose(pack: Pack) {
      loads++;
      await use(pack);
    },
  };
}

/** The app's pack, kept on the device and fetched with the platform's fetch. */
export const packs = packStore(
  AsyncStorage,
  packLoader((url) => fetch(url)),
);

/** The current pack state, re-rendering when it changes. */
export function usePack(): PackState {
  return useSyncExternalStore(packs.subscribe, packs.get, packs.get);
}
