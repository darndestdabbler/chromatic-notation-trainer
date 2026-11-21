import AsyncStorage from '@react-native-async-storage/async-storage';
import { loadManifest, loadNotation, packLoader, type Pack } from '@cnt/core';
import kiteConfig from '@cnt/core/fixtures/packs/kite-4-369/kite-4-369-config.json';
import kiteManifest from '@cnt/core/fixtures/packs/kite-4-369/manifest.json';
import deg45Config from '@cnt/core/fixtures/packs/45deg-369/45deg-369-config.json';
import deg45Manifest from '@cnt/core/fixtures/packs/45deg-369/manifest.json';
import { useSyncExternalStore } from 'react';

import type { KeyValueStorage } from '@/settings/settingsStore';

/** The packs the pack screen offers: the platform site's two, and the one tools/serve-packs.mjs serves. */
export const PACK_URLS = [
  { name: 'Kite 4-369', url: 'https://darndestdabbler.github.io/chromatic-music-notation-exploration-platform/packs/kite-4-369/' },
  { name: '45deg-369', url: 'https://darndestdabbler.github.io/chromatic-music-notation-exploration-platform/packs/45deg-369/' },
  { name: 'Local Kite', url: 'http://localhost:8080/kite-4-369/' },
] as const;

const bundled = (url: string, manifest: unknown, config: unknown): Pack => ({
  url,
  manifest: loadManifest(manifest),
  config,
  notation: loadNotation(config),
});

/** The packs bundled with the app, to choose between with no network: Kite 4-369 and 45deg-369. */
export const BUNDLED_PACKS: readonly Pack[] = [
  bundled(PACK_URLS[0].url, kiteManifest, kiteConfig),
  bundled(PACK_URLS[1].url, deg45Manifest, deg45Config),
];

/** The bundled Kite pack, current until another is loaded or chosen. */
export const BUNDLED_PACK = BUNDLED_PACKS[0];

export interface PackState {
  /** The last good pack. */
  pack: Pack;
  /** The core's error for the last URL that failed to load, until another loads. */
  error: string | null;
  loading: boolean;
}

const KEY = 'pack';

/** A kept pack read back through the core, or undefined if it no longer loads. */
function readPack(text: string | null): Pack | undefined {
  if (!text) return undefined;
  try {
    const { url, manifest, config } = JSON.parse(text);
    return { url, manifest: loadManifest(manifest), config, notation: loadNotation(config) };
  } catch {
    return undefined;
  }
}

/**
 * The current pack, kept in `storage` and loaded through `load` or chosen
 * from the bundled ones: the bundled Kite pack until `restore` reads a kept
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
