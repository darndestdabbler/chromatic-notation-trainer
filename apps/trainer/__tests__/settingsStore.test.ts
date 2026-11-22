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

test('the defaults are 1x, the pack\'s own colours, the metronome off and the piano', () => {
  expect(DEFAULT_SETTINGS).toEqual({ speed: 1, colourblindSafe: false, metronome: false, instrument: 'piano' });
  expect(INSTRUMENTS.map((i) => i.id)).toEqual(['piano']);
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
