import AsyncStorage from '@react-native-async-storage/async-storage';
import { curriculum, generateExercise, mandolin, piano, type ExerciseParams, type Instrument } from '@cnt/core';
import { useSyncExternalStore } from 'react';

import { RANGE, SPEEDS, type Speed } from '@/player/exercisePlayer';

/** The instruments the picker offers. */
export const INSTRUMENTS: readonly Instrument[] = [piano, mandolin];

/** Follow the training program's rounds, or set the exercise's parameters directly. */
export type Mode = 'program' | 'a-la-carte';
const MODES: readonly Mode[] = ['program', 'a-la-carte'];

/** Whether the curriculum has this round in this series. */
const hasRound = (series: unknown, round: unknown) =>
  curriculum.series.some((s) => s.id === series && s.rounds.some((r) => r.id === round));

export interface Settings {
  /** Whether the practice screen follows the training program or the learner's own parameters. */
  mode: Mode;
  /** The parameters the exercise is generated from in à la carte. */
  alaCarte: ExerciseParams;
  /** The series the learner is on in the training program. */
  series: number;
  /** The id of the round of that series the learner is on. */
  round: string;
  /** The exercise player's speed. */
  speed: Speed;
  /** Whether noteheads are drawn in the colourblind-safe palette rather than the pack's own colours. */
  colourblindSafe: boolean;
  /** Whether the metronome clicks under the play-along. */
  metronome: boolean;
  /** The chosen instrument's id. */
  instrument: string;
}

/**
 * A new learner's settings: the training program from its first round, à la
 * carte ready with the chromatic sequence in four beamed eighths, and the
 * metronome off until they turn it on.
 */
export const DEFAULT_SETTINGS: Settings = {
  mode: 'program',
  alaCarte: { notesPerMeasure: 4, rhythm: 'eighth', pitchDomain: 'chromatic', sequenceType: 'chromatic', rhythmType: 'uniform' },
  series: curriculum.series[0].id,
  round: curriculum.series[0].rounds[0].id,
  speed: 1,
  colourblindSafe: false,
  metronome: false,
  instrument: piano.id,
};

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
  const { mode, alaCarte, series, round, speed, colourblindSafe, metronome, instrument } = stored;
  // The series and the round go together: a pair the curriculum does not have is the first round, and a
  // round kept with no series (as before series 2) is series 1's.
  return {
    mode: MODES.includes(mode as Mode) ? (mode as Mode) : DEFAULT_SETTINGS.mode,
    alaCarte: readParams(alaCarte) ?? DEFAULT_SETTINGS.alaCarte,
    series: hasRound(series, round) ? (series as number) : DEFAULT_SETTINGS.series,
    round: hasRound(series ?? DEFAULT_SETTINGS.series, round) ? (round as string) : DEFAULT_SETTINGS.round,
    speed: SPEEDS.includes(speed as Speed) ? (speed as Speed) : DEFAULT_SETTINGS.speed,
    colourblindSafe: typeof colourblindSafe === 'boolean' ? colourblindSafe : DEFAULT_SETTINGS.colourblindSafe,
    metronome: typeof metronome === 'boolean' ? metronome : DEFAULT_SETTINGS.metronome,
    instrument: INSTRUMENTS.some((i) => i.id === instrument) ? (instrument as string) : DEFAULT_SETTINGS.instrument,
  };
}

/** Kept à la carte parameters, or undefined unless the generator accepts them. */
function readParams(value: unknown): ExerciseParams | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const { notesPerMeasure, rhythm, pitchDomain, sequenceType, rhythmType, key } = value as ExerciseParams;
  const params: ExerciseParams = { notesPerMeasure, rhythm, pitchDomain, sequenceType, rhythmType };
  if (key !== undefined) params.key = key;
  try {
    generateExercise(params, 0, RANGE);
    return params;
  } catch {
    return undefined;
  }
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
