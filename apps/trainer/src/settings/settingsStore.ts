import AsyncStorage from '@react-native-async-storage/async-storage';
import { piano, type Instrument } from '@cnt/core';
import { useSyncExternalStore } from 'react';

import { SPEEDS, type Speed } from '@/player/exercisePlayer';

/** The instruments the picker offers. */
export const INSTRUMENTS: readonly Instrument[] = [piano];

export interface Settings {
  /** The exercise player's speed. */
  speed: Speed;
  /** Whether noteheads are drawn in the colourblind-safe palette rather than the pack's own colours. */
  colourblindSafe: boolean;
  /** Whether the metronome clicks under the play-along. */
  metronome: boolean;
  /** The chosen instrument's id. */
  instrument: string;
}

/** A new learner's settings: the metronome is off until they turn it on. */
export const DEFAULT_SETTINGS: Settings = { speed: 1, colourblindSafe: false, metronome: false, instrument: piano.id };

/** The part of AsyncStorage the stores use, so a test can hand them a fake. */
export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

const KEY = 'settings';

/** Settings from their stored JSON: each value that is missing, unreadable or out of range is the default. */
export function readSettings(text: string | null): Settings {
  let stored: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(text ?? '{}');
    if (typeof parsed === 'object' && parsed !== null) stored = parsed;
  } catch {}
  const { speed, colourblindSafe, metronome, instrument } = stored;
  return {
    speed: SPEEDS.includes(speed as Speed) ? (speed as Speed) : DEFAULT_SETTINGS.speed,
    colourblindSafe: typeof colourblindSafe === 'boolean' ? colourblindSafe : DEFAULT_SETTINGS.colourblindSafe,
    metronome: typeof metronome === 'boolean' ? metronome : DEFAULT_SETTINGS.metronome,
    instrument: INSTRUMENTS.some((i) => i.id === instrument) ? (instrument as string) : DEFAULT_SETTINGS.instrument,
  };
}

/** The settings, kept in `storage`: the defaults until `restore` reads what was kept. */
export function settingsStore(storage: KeyValueStorage) {
  let current = DEFAULT_SETTINGS;
  /** Counts the updates, so a restore that an update overtook does not undo it. */
  let updates = 0;
  const listeners = new Set<() => void>();
  const set = (next: Settings) => {
    current = next;
    listeners.forEach((listener) => listener());
  };
  return {
    get: () => current,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    /** Reads the kept settings; if storage fails, or an update came first, the current ones stay. */
    async restore() {
      const before = updates;
      try {
        const kept = readSettings(await storage.getItem(KEY));
        if (updates === before) set(kept);
      } catch {}
    },
    /** Changes some settings now and keeps them; a storage failure loses only the keeping. */
    async update(change: Partial<Settings>) {
      updates++;
      set({ ...current, ...change });
      try {
        await storage.setItem(KEY, JSON.stringify(current));
      } catch {}
    },
  };
}

/** The app's settings, kept on the device. */
export const settings = settingsStore(AsyncStorage);

/** The current settings, re-rendering when they change. */
export function useSettings(): Settings {
  return useSyncExternalStore(settings.subscribe, settings.get, settings.get);
}
