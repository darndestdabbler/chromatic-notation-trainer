import {
  DEFAULT_SETTINGS,
  INSTRUMENTS,
  readSettings,
  settingsStore,
  type KeyValueStorage,
} from '../src/settings/settingsStore';

function fakeStorage(items: Record<string, string> = {}) {
  const storage: KeyValueStorage = {
    getItem: async (key) => items[key] ?? null,
    setItem: async (key, value) => void (items[key] = value),
  };
  return { storage, items };
}

const EIGHTHS = { notesPerMeasure: 4, rhythm: 'eighth', pitchDomain: 'chromatic', sequenceType: 'chromatic', rhythmType: 'uniform' } as const;

test('the defaults are the program from its first round, 1x, the pack\'s own colours, the metronome off and the piano', () => {
  expect(DEFAULT_SETTINGS).toEqual({
    mode: 'program',
    alaCarte: EIGHTHS,
    series: 1,
    round: 'whole',
    speed: 1,
    colourblindSafe: false,
    metronome: false,
    instrument: 'piano',
  });
  expect(INSTRUMENTS.map((i) => i.id)).toEqual(['piano', 'mandolin']);
});

test('a new store holds the defaults, and restores them when nothing is kept', async () => {
  const store = settingsStore(fakeStorage().storage);
  expect(store.get()).toEqual(DEFAULT_SETTINGS);
  expect(store.get().metronome).toBe(false);
  await store.restore();
  expect(store.get()).toEqual(DEFAULT_SETTINGS);
});

test('update changes the settings at once, tells subscribers and keeps them for the next start', async () => {
  const { storage } = fakeStorage();
  const store = settingsStore(storage);
  const listener = jest.fn();
  store.subscribe(listener);
  await store.update({ speed: 0.5, metronome: true });
  expect(store.get()).toEqual({ ...DEFAULT_SETTINGS, speed: 0.5, metronome: true });
  expect(listener).toHaveBeenCalled();
  await store.update({ colourblindSafe: true });

  const restarted = settingsStore(storage);
  await restarted.restore();
  expect(restarted.get()).toEqual({ ...DEFAULT_SETTINGS, speed: 0.5, metronome: true, colourblindSafe: true });
});

test('update keeps the mode, the à la carte parameters and its key, the series and the round, and a restart restores them', async () => {
  const { storage } = fakeStorage();
  const store = settingsStore(storage);
  const gRandom = { ...EIGHTHS, notesPerMeasure: 3, rhythm: 'half' as const, pitchDomain: 'scale' as const, sequenceType: 'random' as const, key: 'G' };
  await store.update({ mode: 'a-la-carte', alaCarte: gRandom, series: 2, round: 'quarter' });

  const restarted = settingsStore(storage);
  await restarted.restore();
  expect(restarted.get()).toEqual({ ...DEFAULT_SETTINGS, mode: 'a-la-carte', alaCarte: gRandom, series: 2, round: 'quarter' });
});

test('readSettings takes the default for a bad mode, parameters the generator refuses and an unknown round', () => {
  const read = (kept: object) => readSettings(JSON.stringify(kept));
  expect(read({ mode: 'freestyle' }).mode).toBe('program');
  expect(read({ mode: 'a-la-carte' }).mode).toBe('a-la-carte');
  expect(read({ alaCarte: { ...EIGHTHS, notesPerMeasure: 9 } }).alaCarte).toEqual(EIGHTHS);
  expect(read({ alaCarte: { ...EIGHTHS, rhythm: 'sixteenth' } }).alaCarte).toEqual(EIGHTHS);
  expect(read({ alaCarte: 'eighths' }).alaCarte).toEqual(EIGHTHS);
  expect(read({ alaCarte: { ...EIGHTHS, notesPerMeasure: 5, extra: true } }).alaCarte).toEqual({ ...EIGHTHS, notesPerMeasure: 5 });
  expect(read({ round: 'sixteenth' }).round).toBe('whole');
  expect(read({ round: 'eighth' }).round).toBe('eighth');
  expect(read({ alaCarte: { ...EIGHTHS, key: 'G' } }).alaCarte).toEqual({ ...EIGHTHS, key: 'G' });
  expect(read({ alaCarte: { ...EIGHTHS, key: 'H' } }).alaCarte).toEqual(EIGHTHS);
  expect(read({ alaCarte: { ...EIGHTHS, pitchDomain: 'scale' } }).alaCarte).toEqual(EIGHTHS);
});

test('readSettings keeps a series and round the curriculum has, and takes series 1, round whole for one it does not', () => {
  const read = (kept: object) => readSettings(JSON.stringify(kept));
  const pair = (s: { series: number; round: string }) => [s.series, s.round];
  expect(pair(read({ series: 2, round: 'half' }))).toEqual([2, 'half']);
  expect(pair(read({ series: 3, round: 'eighth' }))).toEqual([3, 'eighth']);
  expect(pair(read({ round: 'quarter' }))).toEqual([1, 'quarter']);
  expect(pair(read({ series: 2, round: 'whole' }))).toEqual([1, 'whole']);
  expect(pair(read({ series: 4, round: 'half' }))).toEqual([1, 'whole']);
  expect(pair(read({ series: '2', round: 'half' }))).toEqual([1, 'whole']);
});

test('an unsubscribed listener is not told', async () => {
  const store = settingsStore(fakeStorage().storage);
  const listener = jest.fn();
  store.subscribe(listener)();
  await store.update({ speed: 2 });
  expect(listener).not.toHaveBeenCalled();
});

test('readSettings takes each kept value that is good and the default for each that is not', () => {
  expect(readSettings(null)).toEqual(DEFAULT_SETTINGS);
  expect(readSettings('not json')).toEqual(DEFAULT_SETTINGS);
  expect(readSettings('[1]')).toEqual(DEFAULT_SETTINGS);
  expect(readSettings(JSON.stringify({ speed: 3, colourblindSafe: 'yes', metronome: true, instrument: 'kazoo' }))).toEqual({
    ...DEFAULT_SETTINGS,
    metronome: true,
  });
  expect(readSettings(JSON.stringify({ speed: 0.25 })).speed).toBe(0.25);
  expect(readSettings(JSON.stringify({ instrument: 'mandolin' })).instrument).toBe('mandolin');
});

test('a restore that an update overtakes leaves the update in place', async () => {
  let resolve!: (text: string | null) => void;
  const storage: KeyValueStorage = {
    getItem: () => new Promise((r) => (resolve = r)),
    setItem: async () => {},
  };
  const store = settingsStore(storage);
  const restoring = store.restore();
  await store.update({ speed: 0.5 });
  resolve(JSON.stringify({ ...DEFAULT_SETTINGS, speed: 1 }));
  await restoring;
  expect(store.get().speed).toBe(0.5);
});

test('a storage that fails keeps the settings in use', async () => {
  const storage: KeyValueStorage = {
    getItem: () => Promise.reject(new Error('no storage')),
    setItem: () => Promise.reject(new Error('no storage')),
  };
  const store = settingsStore(storage);
  await store.restore();
  await store.update({ speed: 1.5 });
  expect(store.get().speed).toBe(1.5);
});
