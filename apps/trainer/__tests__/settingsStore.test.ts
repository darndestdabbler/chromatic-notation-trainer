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

test("the defaults are the program from its first bar, 1x, the pack's own colours, half speed first and the piano", () => {
  expect(DEFAULT_SETTINGS).toEqual({
    mode: 'program',
    alaCarte: EIGHTHS,
    series: 1,
    group: 0,
    speed: 1,
    colourblindSafe: false,
    halfSpeedFirst: true,
    instrument: 'piano',
  });
  expect(INSTRUMENTS.map((i) => i.id)).toEqual(['piano', 'mandolin']);
});

test('a new store holds the defaults, and restores them when nothing is kept', async () => {
  const store = settingsStore(fakeStorage().storage);
  expect(store.get()).toEqual(DEFAULT_SETTINGS);
  expect(store.get().halfSpeedFirst).toBe(true);
  await store.restore();
  expect(store.get()).toEqual(DEFAULT_SETTINGS);
});

test('update changes the settings at once, tells subscribers and keeps them for the next start', async () => {
  const { storage } = fakeStorage();
  const store = settingsStore(storage);
  const listener = jest.fn();
  store.subscribe(listener);
  await store.update({ speed: 0.5, halfSpeedFirst: false });
  expect(store.get()).toEqual({ ...DEFAULT_SETTINGS, speed: 0.5, halfSpeedFirst: false });
  expect(listener).toHaveBeenCalled();
  await store.update({ colourblindSafe: true });

  const restarted = settingsStore(storage);
  await restarted.restore();
  expect(restarted.get()).toEqual({ ...DEFAULT_SETTINGS, speed: 0.5, halfSpeedFirst: false, colourblindSafe: true });
});

test('update keeps the mode, the à la carte parameters and its key, the series and the group, and a restart restores them', async () => {
  const { storage } = fakeStorage();
  const store = settingsStore(storage);
  const gRandom = { ...EIGHTHS, notesPerMeasure: 3, rhythm: 'half' as const, pitchDomain: 'scale' as const, sequenceType: 'random' as const, key: 'G' };
  await store.update({ mode: 'a-la-carte', alaCarte: gRandom, series: 2, group: 5 });

  const restarted = settingsStore(storage);
  await restarted.restore();
  expect(restarted.get()).toEqual({ ...DEFAULT_SETTINGS, mode: 'a-la-carte', alaCarte: gRandom, series: 2, group: 5 });
});

test('readSettings takes the default for a bad mode and parameters the generator refuses', () => {
  const read = (kept: object) => readSettings(JSON.stringify(kept));
  expect(read({ mode: 'freestyle' }).mode).toBe('program');
  expect(read({ mode: 'a-la-carte' }).mode).toBe('a-la-carte');
  expect(read({ alaCarte: { ...EIGHTHS, notesPerMeasure: 9 } }).alaCarte).toEqual(EIGHTHS);
  expect(read({ alaCarte: { ...EIGHTHS, rhythm: 'sixteenth' } }).alaCarte).toEqual(EIGHTHS);
  expect(read({ alaCarte: 'eighths' }).alaCarte).toEqual(EIGHTHS);
  expect(read({ alaCarte: { ...EIGHTHS, notesPerMeasure: 5, extra: true } }).alaCarte).toEqual({ ...EIGHTHS, notesPerMeasure: 5 });
  expect(read({ alaCarte: { ...EIGHTHS, key: 'G' } }).alaCarte).toEqual({ ...EIGHTHS, key: 'G' });
  expect(read({ alaCarte: { ...EIGHTHS, key: 'H' } }).alaCarte).toEqual(EIGHTHS);
  expect(read({ alaCarte: { ...EIGHTHS, pitchDomain: 'scale' } }).alaCarte).toEqual(EIGHTHS);
});

test("readSettings keeps a series the curriculum has and a group of its bars, else the series' first group or series 1", () => {
  const read = (kept: object) => readSettings(JSON.stringify(kept));
  const place = (s: { series: number; group: number }) => [s.series, s.group];
  // Series 1 has 42 groups, series 2 and 3 ten each.
  expect(place(read({ series: 1, group: 41 }))).toEqual([1, 41]);
  expect(place(read({ series: 2, group: 9 }))).toEqual([2, 9]);
  expect(place(read({ group: 7 }))).toEqual([1, 7]);
  expect(place(read({ series: 2, group: 10 }))).toEqual([2, 0]);
  expect(place(read({ series: 3, group: -1 }))).toEqual([3, 0]);
  expect(place(read({ series: 3, group: 1.5 }))).toEqual([3, 0]);
  expect(place(read({ series: 3, group: '2' }))).toEqual([3, 0]);
  expect(place(read({ series: 4, group: 2 }))).toEqual([1, 2]);
  expect(place(read({ series: '2', group: 2 }))).toEqual([1, 2]);
});

test('a round kept before groups is read as its first group, so an upgrade keeps the learner\'s place', () => {
  const read = (kept: object) => readSettings(JSON.stringify(kept));
  // Series 1: twelve groups of whole notes, twelve of half notes, six of quarters, twelve of eighths.
  expect(read({ series: 1, round: 'whole' })).toEqual(DEFAULT_SETTINGS);
  expect(read({ series: 1, round: 'quarter' })).toMatchObject({ series: 1, group: 24 });
  expect(read({ series: 1, round: 'eighth', metronome: true })).toEqual({ ...DEFAULT_SETTINGS, group: 30 });
  // Series 2: four groups of half notes, two of quarters, four of eighths.
  expect(read({ series: 2, round: 'quarter' })).toEqual({ ...DEFAULT_SETTINGS, series: 2, group: 4 });
  expect(read({ series: 3, round: 'eighth' })).toMatchObject({ series: 3, group: 6 });
  // A round kept with no series was series 1's.
  expect(read({ round: 'half' })).toMatchObject({ series: 1, group: 12 });
  // A round the series does not have is read as its first group; a kept group comes before a kept round.
  expect(read({ series: 2, round: 'whole' })).toMatchObject({ series: 2, group: 0 });
  expect(read({ series: 2, round: 'quarter', group: 7 })).toMatchObject({ series: 2, group: 7 });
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
  expect(readSettings(JSON.stringify({ speed: 3, colourblindSafe: 'yes', halfSpeedFirst: false, instrument: 'kazoo' }))).toEqual({
    ...DEFAULT_SETTINGS,
    halfSpeedFirst: false,
  });
  // A metronome kept before every pass clicked the beat is passed over.
  expect(readSettings(JSON.stringify({ metronome: true }))).toEqual(DEFAULT_SETTINGS);
  expect(readSettings(JSON.stringify({ halfSpeedFirst: 'no' })).halfSpeedFirst).toBe(true);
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
