import AsyncStorage from '@react-native-async-storage/async-storage';
import { loadManifest, loadNotation, packLoader, type Pack } from '@cnt/core';
import kiteConfig from '@cnt/core/fixtures/packs/kite-4-369/kite-4-369-config.json';
import kiteManifest from '@cnt/core/fixtures/packs/kite-4-369/manifest.json';
import { useSyncExternalStore } from 'react';

import type { KeyValueStorage } from '@/settings/settingsStore';

/** The packs the pack screen offers: the platform site's two, and the one tools/serve-packs.mjs serves. */
export const PACK_URLS = [
  { name: 'Kite 4-369', url: 'https://darndestdabbler.github.io/chromatic-music-notation-exploration-platform/packs/kite-4-369/' },
  { name: '45deg-369', url: 'https://darndestdabbler.github.io/chromatic-music-notation-exploration-platform/packs/45deg-369/' },
  { name: 'Local Kite', url: 'http://localhost:8080/kite-4-369/' },
] as const;

/** The Kite pack bundled with the app, current until another is loaded. */
export const BUNDLED_PACK: Pack = {
  url: PACK_URLS[0].url,
  manifest: loadManifest(kiteManifest),
  config: kiteConfig,
  notation: loadNotation(kiteConfig),
};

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
 * The current pack, kept in `storage` and loaded through `load`: the bundled
 * pack until `restore` reads a kept one. A URL that fails to load leaves the
 * last good pack current and holds the core's error.
 */
export function packStore(storage: KeyValueStorage, load: (url: string) => Promise<Pack>) {
  let current: PackState = { pack: BUNDLED_PACK, error: null, loading: false };
  /** Counts the loads, so a restore that a load overtook does not undo it. */
  let loads = 0;
  const listeners = new Set<() => void>();
  const set = (next: PackState) => {
    current = next;
    listeners.forEach((listener) => listener());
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
      set({ pack, error: null, loading: false });
      try {
        await storage.setItem(KEY, JSON.stringify({ url: pack.url, manifest: pack.manifest, config: pack.config }));
      } catch {}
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
