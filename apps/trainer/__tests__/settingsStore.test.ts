import { mandolin, midiNumber, NOTE_COMB_LOWEST, piano, recorder, songIn, songs, ukulele } from '@cnt/core';

import { BUNDLED_PACKS } from '../src/pack/packStore';
import {
  CHOICES,
  DEFAULT_SETTINGS,
  INSTRUMENTS,
  isGotIt,
  NEW_PROGRESS,
  placeLabel,
  programProgress,
  playedInstrument,
  playedRange,
  readSettings,
  settingsStore,
  stemPlaceOf,
  TOUCH,
  TOUCH_BUTTONS,
  TOUCH_MODES,
  TOUCH_RANGE,
  TOUCH_RHYTHMS,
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

test("the defaults are the program from its first bar, 1x, the pack's own colours, the click off, a full bar's lead-in and the piano", () => {
  expect(DEFAULT_SETTINGS).toEqual({
    mode: 'program',
    alaCarte: EIGHTHS,
    series: 1,
    song: null,
    group: 0,
    songKey: 'C',
    speed: 1,
    colourblindSafe: false,
    stems: {},
    click: false,
    leadIn: 'full',
    instrument: 'piano',
    touchFace: 'staff',
    touchMode: 'piano',
    touchButtons: 'all',
    touchRhythm: 'fixed',
    gotIt: [],
    programs: {},
  });
  expect(INSTRUMENTS.map((i) => i.id)).toEqual(['mandolin', 'piano', 'recorder', 'ukulele']);
});

// The list as session 121's form approved it: Touch first, then the instruments in alphabetical order.
test('the choices are Touch, which plays as the piano, then Mandolin, Piano, Recorder and Ukulele, each once', () => {
  expect(CHOICES).toEqual([
    { id: TOUCH, name: 'Touch' },
    { id: 'mandolin', name: 'Mandolin' },
    { id: 'piano', name: 'Piano' },
    { id: 'recorder', name: 'Recorder' },
    { id: 'ukulele', name: 'Ukulele' },
  ]);
  expect(new Set(CHOICES.map((c) => c.id)).size).toBe(CHOICES.length);
  expect(playedInstrument(TOUCH)).toBe(piano);
  expect(playedInstrument('mandolin')).toBe(mandolin);
  expect(playedInstrument('ukulele')).toBe(ukulele);
  expect(playedInstrument('recorder')).toBe(recorder);
  expect(playedInstrument('kazoo')).toBe(piano);
});

test('each of the five choices stored is read back as itself, and an unknown one, or none, is the piano', async () => {
  for (const { id } of CHOICES) {
    expect(readSettings(JSON.stringify({ instrument: id })).instrument).toBe(id);
    const { storage, items } = fakeStorage();
    await settingsStore(storage).update({ instrument: id });
    const restarted = settingsStore(fakeStorage(items).storage);
    await restarted.restore();
    expect(restarted.get().instrument).toBe(id);
  }
  expect(readSettings(JSON.stringify({ instrument: 'kazoo' })).instrument).toBe('piano');
  expect(readSettings(null).instrument).toBe('piano');
});

test("Touch and each face are kept and read back; an unknown face is heads on a staff", async () => {
  for (const touchFace of ['staff', 'letters', 'heads'] as const) {
    const { storage, items } = fakeStorage();
    await settingsStore(storage).update({ instrument: TOUCH, touchFace });
    const restarted = settingsStore(fakeStorage(items).storage);
    await restarted.restore();
    expect(restarted.get()).toMatchObject({ instrument: TOUCH, touchFace });
  }
  expect(readSettings(JSON.stringify({ touchFace: 'keys' })).touchFace).toBe('staff');
  expect(readSettings(JSON.stringify({ touchFace: 3 })).touchFace).toBe('staff');
});

test("Touch's three modes, Strike, Pluck and Strum, are each kept and read back; Strike by default, and a mode not understood is Strike", async () => {
  expect(TOUCH_MODES).toEqual([
    { id: 'piano', name: 'Strike', like: 'like a piano, one note at a time' },
    { id: 'guitar', name: 'Pluck', like: 'like a guitar: pull a note to pluck it' },
    {
      id: 'guitar-chords',
      name: 'Strum',
      like: 'like a guitar: tap notes first, then pull one to strum the chord; for playing freely, the exercises have no chords yet',
    },
  ]);
  // Each stored id reads as itself: the Pluck/Strum of sessions 106 to 126 (guitar) as Pluck.
  for (const [touchMode, name] of [
    ['piano', 'Strike'],
    ['guitar', 'Pluck'],
    ['guitar-chords', 'Strum'],
  ] as const) {
    const kept = readSettings(JSON.stringify({ instrument: TOUCH, touchMode })).touchMode;
    expect(kept).toBe(touchMode);
    expect(TOUCH_MODES.find((m) => m.id === kept)!.name).toBe(name);
  }
  for (const touchMode of ['piano', 'guitar', 'guitar-chords'] as const) {
    const { storage, items } = fakeStorage();
    await settingsStore(storage).update({ instrument: TOUCH, touchMode });
    const restarted = settingsStore(fakeStorage(items).storage);
    await restarted.restore();
    expect(restarted.get()).toMatchObject({ instrument: TOUCH, touchMode });
  }
  expect(readSettings(null).touchMode).toBe('piano');
  expect(readSettings(JSON.stringify({ touchMode: 'banjo' })).touchMode).toBe('piano');
  expect(readSettings(JSON.stringify({ touchMode: 1 })).touchMode).toBe('piano');
});

test("each of the buttons' three settings is kept and read back; All by default, and a setting not understood is All", async () => {
  expect(TOUCH_BUTTONS).toEqual([
    { id: 'all', name: 'All' },
    { id: 'key', name: 'In the key' },
    { id: 'marked', name: 'Next note marked' },
  ]);
  for (const touchButtons of ['all', 'key', 'marked'] as const) {
    const { storage, items } = fakeStorage();
    await settingsStore(storage).update({ instrument: TOUCH, touchButtons });
    const restarted = settingsStore(fakeStorage(items).storage);
    await restarted.restore();
    expect(restarted.get()).toMatchObject({ instrument: TOUCH, touchButtons });
  }
  expect(readSettings(null).touchButtons).toBe('all');
  expect(readSettings(JSON.stringify({ touchButtons: 'some' })).touchButtons).toBe('all');
  expect(readSettings(JSON.stringify({ touchButtons: 2 })).touchButtons).toBe('all');
});

test("settings stored by the last build, its Pluck/Strum kept as guitar, load as Pluck, through the store too", async () => {
  const last = { ...DEFAULT_SETTINGS, instrument: TOUCH, touchMode: 'guitar' };
  expect(readSettings(JSON.stringify(last))).toEqual({ ...DEFAULT_SETTINGS, instrument: TOUCH, touchMode: 'guitar' });
  const restarted = settingsStore(fakeStorage({ settings: JSON.stringify(last) }).storage);
  await restarted.restore();
  expect(TOUCH_MODES.find((m) => m.id === restarted.get().touchMode)!.name).toBe('Pluck');
});

test('a stored Next note only, which went in session 114, is read as Next note marked, through the store too', async () => {
  const last = { ...DEFAULT_SETTINGS, instrument: TOUCH, touchButtons: 'only' };
  expect(readSettings(JSON.stringify(last))).toEqual({ ...DEFAULT_SETTINGS, instrument: TOUCH, touchButtons: 'marked' });
  const restarted = settingsStore(fakeStorage({ settings: JSON.stringify(last) }).storage);
  await restarted.restore();
  expect(restarted.get().touchButtons).toBe('marked');
});

test("settings stored by an earlier build, with the octave's setting and a Pluck or Strum mode, load without error, with no octave setting and as that mode", async () => {
  for (const touchMode of ['guitar', 'guitar-chords'] as const) {
    for (const touchOctave of ['automatic', 'hinted', 'manual']) {
      const last = { ...DEFAULT_SETTINGS, instrument: TOUCH, touchMode, touchOctave, touchButtons: 'key', touchRhythm: 'adaptive' };
      const read = readSettings(JSON.stringify(last));
      expect(read).not.toHaveProperty('touchOctave');
      expect(read).toEqual({ ...DEFAULT_SETTINGS, instrument: TOUCH, touchMode, touchButtons: 'key', touchRhythm: 'adaptive' });
      // Through the store, a restart restores them the same way.
      const restarted = settingsStore(fakeStorage({ settings: JSON.stringify(last) }).storage);
      await restarted.restore();
      expect(restarted.get()).toEqual(read);
    }
  }
});

test('each rhythm is kept and read back; Fixed by default, and a rhythm not understood is Fixed', async () => {
  expect(TOUCH_RHYTHMS).toEqual([
    { id: 'fixed', name: 'Fixed rhythm' },
    { id: 'adaptive', name: 'Adaptive rhythm' },
  ]);
  for (const touchRhythm of ['fixed', 'adaptive'] as const) {
    const { storage, items } = fakeStorage();
    await settingsStore(storage).update({ instrument: TOUCH, touchRhythm });
    const restarted = settingsStore(fakeStorage(items).storage);
    await restarted.restore();
    expect(restarted.get()).toMatchObject({ instrument: TOUCH, touchRhythm });
  }
  expect(readSettings(null).touchRhythm).toBe('fixed');
  expect(readSettings(JSON.stringify({ touchRhythm: 'rubato' })).touchRhythm).toBe('fixed');
  expect(readSettings(JSON.stringify({ touchRhythm: 1 })).touchRhythm).toBe('fixed');
});

test("under Touch a song key is checked against the piano's keys", () => {
  const offered = readSettings(JSON.stringify({ instrument: TOUCH, songKey: piano.keys[1] }));
  expect(offered).toMatchObject({ instrument: TOUCH, songKey: piano.keys[1] });
  const other = mandolin.keys.find((k) => !piano.keys.includes(k))!;
  expect(readSettings(JSON.stringify({ instrument: TOUCH, songKey: other })).songKey).toBe(piano.keys[0]);
});

test("Touch plays in F#3 to B5, the NoteComb's thirty notes from NOTE_COMB_LOWEST; the piano and the mandolin in their own ranges", () => {
  expect(TOUCH_RANGE).toEqual({ lowest: NOTE_COMB_LOWEST, highest: NOTE_COMB_LOWEST + 29 });
  expect(TOUCH_RANGE).toEqual({ lowest: 54, highest: 83 });
  expect(playedRange(TOUCH)).toBe(TOUCH_RANGE);
  expect(playedRange('piano')).toBeUndefined();
  expect(playedRange('mandolin')).toBeUndefined();
});

test("under Touch every bundled song keeps each of the piano's keys, the melody in F#3 to B5; a key not offered falls to the first that is", () => {
  for (const s of songs) {
    for (const songKey of piano.keys) {
      const stored = { instrument: TOUCH, series: s.after, song: s.id, songKey };
      expect(readSettings(JSON.stringify(stored))).toMatchObject({ song: s.id, songKey });
      const melody = songIn(s.id, songKey, piano, undefined, TOUCH_RANGE).bars.flat();
      const midis = melody.flatMap((n) => (n.pitch ? [midiNumber(n.pitch)] : []));
      expect(Math.min(...midis)).toBeGreaterThanOrEqual(TOUCH_RANGE.lowest);
      expect(Math.max(...midis)).toBeLessThanOrEqual(TOUCH_RANGE.highest);
    }
    const unoffered = { instrument: TOUCH, series: s.after, song: s.id, songKey: 'Eb' };
    expect(readSettings(JSON.stringify(unoffered)).songKey).toBe(piano.keys[0]);
  }
  // With the piano the same keys are kept, as before.
  for (const songKey of piano.keys) {
    expect(readSettings(JSON.stringify({ series: 3, song: 'frere-jacques', songKey })).songKey).toBe(songKey);
  }
});

test("update keeps the song after series 3, its group and key, and a restart restores them", async () => {
  const { storage } = fakeStorage();
  const store = settingsStore(storage);
  await store.update({ series: 3, song: 'frere-jacques', group: 0, songKey: 'F' });
  const restarted = settingsStore(storage);
  await restarted.restore();
  expect(restarted.get()).toEqual({
    ...DEFAULT_SETTINGS,
    series: 3,
    song: 'frere-jacques',
    group: 0,
    songKey: 'F',
  });
});

test("readSettings keeps a song after its own series and a group of its run and a key the instrument offers, else the defaults", () => {
  const read = (kept: object) => readSettings(JSON.stringify(kept));
  const place = (s: { series: number; song: string | null; group: number }) => [s.series, s.song, s.group];
  // Frère Jacques follows series 3, played whole as one group: a group kept from when a song was cut into two-bar
  // groups is its one group.
  expect(place(read({ series: 3, song: 'frere-jacques', group: 0 }))).toEqual([3, 'frere-jacques', 0]);
  for (const group of [1, 3, 4]) expect(place(read({ series: 3, song: 'frere-jacques', group }))).toEqual([3, 'frere-jacques', 0]);
  expect(place(read({ series: 3, song: 'au-clair', group: 2 }))).toEqual([3, null, 2]);
  expect(place(read({ series: 2, song: 'frere-jacques', group: 2 }))).toEqual([2, null, 2]);
  expect(place(read({ series: 3, song: 7, group: 2 }))).toEqual([3, null, 2]);
  // The key is one of the kept instrument's: the piano's C, G and F, the mandolin's G, D and A.
  expect(read({ songKey: 'G' }).songKey).toBe('G');
  expect(read({ songKey: 'D' }).songKey).toBe('C');
  expect(read({ songKey: 'D', instrument: 'mandolin' }).songKey).toBe('D');
  expect(read({ instrument: 'mandolin' }).songKey).toBe('G');
  expect(read({ songKey: 'F', instrument: 'mandolin' }).songKey).toBe('G');
});

test('settings stored by the last build load with no part: a song is its melody alone', () => {
  for (const songPart of ['root', 'root-and-fifth', 'roots', 'melody']) {
    const stored = { series: 7, song: 'mary-had-a-little-lamb', songKey: 'G', songPart };
    const read = readSettings(JSON.stringify(stored));
    expect(read).toMatchObject({ series: 7, song: 'mary-had-a-little-lamb', songKey: 'G' });
    expect(read).not.toHaveProperty('songPart');
    expect(read).toEqual({ ...DEFAULT_SETTINGS, series: 7, song: 'mary-had-a-little-lamb', songKey: 'G' });
  }
});

test('a new store holds the defaults, and restores them when nothing is kept', async () => {
  const store = settingsStore(fakeStorage().storage);
  expect(store.get()).toEqual(DEFAULT_SETTINGS);
  expect(store.get().click).toBe(false);
  await store.restore();
  expect(store.get()).toEqual(DEFAULT_SETTINGS);
});

test('update changes the settings at once, tells subscribers and keeps them for the next start', async () => {
  const { storage } = fakeStorage();
  const store = settingsStore(storage);
  const listener = jest.fn();
  store.subscribe(listener);
  await store.update({ speed: 0.5, click: true });
  expect(store.get()).toEqual({ ...DEFAULT_SETTINGS, speed: 0.5, click: true });
  expect(listener).toHaveBeenCalled();
  await store.update({ colourblindSafe: true });

  const restarted = settingsStore(storage);
  await restarted.restore();
  expect(restarted.get()).toEqual({ ...DEFAULT_SETTINGS, speed: 0.5, click: true, colourblindSafe: true });
});

test('the palette kept by an earlier version, under the key colourblindSafe, is still read', () => {
  expect(readSettings('{"speed":0.5,"colourblindSafe":true}')).toEqual({ ...DEFAULT_SETTINGS, speed: 0.5, colourblindSafe: true });
});

test('the lead-in is a full bar by default; Two beats is kept across a restart, and an unknown value is read as a full bar', async () => {
  const { storage, items } = fakeStorage();
  const store = settingsStore(storage);
  expect(store.get().leadIn).toBe('full');
  await store.update({ leadIn: 'two' });
  const restarted = settingsStore(storage);
  await restarted.restore();
  expect(restarted.get()).toEqual({ ...DEFAULT_SETTINGS, leadIn: 'two' });
  items.settings = JSON.stringify({ leadIn: 'three' });
  const unknown = settingsStore(storage);
  await unknown.restore();
  expect(unknown.get().leadIn).toBe('full');
  expect(readSettings(JSON.stringify({ leadIn: 2 })).leadIn).toBe('full');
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
  // Series 1 to 3 have eight groups, 4 to 6 four, 7 one; 8 to 10 thirteen, 11 to 13 four, 14 two; 15 to 19 four.
  expect(place(read({ series: 1, group: 7 }))).toEqual([1, 7]);
  expect(place(read({ series: 8, group: 12 }))).toEqual([8, 12]);
  expect(place(read({ series: 14, group: 1 }))).toEqual([14, 1]);
  expect(place(read({ series: 19, group: 3 }))).toEqual([19, 3]);
  expect(place(read({ series: 19, group: 4 }))).toEqual([19, 0]);
  expect(place(read({ group: 7 }))).toEqual([1, 7]);
  expect(place(read({ series: 1, group: 8 }))).toEqual([1, 0]);
  expect(place(read({ series: 4, group: 4 }))).toEqual([4, 0]);
  expect(place(read({ series: 7, group: 1 }))).toEqual([7, 0]);
  expect(place(read({ series: 3, group: -1 }))).toEqual([3, 0]);
  expect(place(read({ series: 3, group: 1.5 }))).toEqual([3, 0]);
  expect(place(read({ series: 3, group: '2' }))).toEqual([3, 0]);
  expect(place(read({ series: 20, group: 2 }))).toEqual([1, 2]);
  expect(place(read({ series: '2', group: 2 }))).toEqual([1, 2]);
});

test('a round kept by an older version is not read: the kept series and group stand, else the first', () => {
  const read = (kept: object) => readSettings(JSON.stringify(kept));
  expect(read({ series: 1, round: 'quarter' })).toEqual(DEFAULT_SETTINGS);
  expect(read({ series: 2, round: 'eighth', metronome: true })).toEqual({ ...DEFAULT_SETTINGS, series: 2 });
  expect(read({ series: 2, round: 'quarter', group: 5 })).toMatchObject({ series: 2, group: 5 });
  expect(read({ round: 'half' })).toEqual(DEFAULT_SETTINGS);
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
  expect(readSettings(JSON.stringify({ speed: 3, colourblindSafe: 'yes', click: true, instrument: 'kazoo' }))).toEqual({
    ...DEFAULT_SETTINGS,
    click: true,
  });
  // A metronome kept before every pass clicked the beat is passed over.
  expect(readSettings(JSON.stringify({ metronome: true }))).toEqual(DEFAULT_SETTINGS);
  expect(readSettings(JSON.stringify({ click: 'on' })).click).toBe(false);
  // Half speed first, kept by an older version, is ignored.
  expect(readSettings(JSON.stringify({ halfSpeedFirst: false }))).toEqual(DEFAULT_SETTINGS);
  expect(readSettings(JSON.stringify({ halfSpeedFirst: true, click: true }))).toEqual({ ...DEFAULT_SETTINGS, click: true });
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

test('the "got it" marks are kept and read back in the program\'s order', async () => {
  const { storage } = fakeStorage();
  const store = settingsStore(storage);
  const marks = [
    { series: 3, song: 'frere-jacques' },
    { series: 4, song: null },
  ];
  await store.update({ gotIt: marks });
  const restarted = settingsStore(storage);
  await restarted.restore();
  expect(restarted.get()).toEqual({ ...DEFAULT_SETTINGS, gotIt: marks });
  expect(readSettings(JSON.stringify({ gotIt: [marks[1], marks[0]] })).gotIt).toEqual(marks);
});

test("readSettings drops a mark of a place the program does not have, a malformed one and a repeat", () => {
  const read = (gotIt: unknown) => readSettings(JSON.stringify({ gotIt })).gotIt;
  expect(read([{ series: 20, song: null }, { series: 4, song: null }])).toEqual([{ series: 4, song: null }]);
  expect(read([{ series: 4, song: 'frere-jacques' }, { series: 3, song: 'au-clair' }])).toEqual([]);
  expect(read([{ series: 4 }, { series: '4', song: null }, 4, null, 'series 4'])).toEqual([]);
  expect(read([{ series: 4, song: null }, { series: 4, song: null }])).toEqual([{ series: 4, song: null }]);
  expect(read('all')).toEqual([]);
});

test('isGotIt says whether a series or a song is marked', () => {
  const marks = [
    { series: 3, song: 'frere-jacques' },
    { series: 4, song: null },
  ];
  expect(isGotIt(marks, { series: 4 })).toBe(true);
  expect(isGotIt(marks, { series: 4, song: null })).toBe(true);
  expect(isGotIt(marks, { series: 3 })).toBe(false);
  expect(isGotIt(marks, { series: 3, song: 'frere-jacques' })).toBe(true);
  expect(isGotIt([], { series: 4 })).toBe(false);
});

test('placeLabel names a series by its number and a song by its title', () => {
  expect(placeLabel({ series: 12, name: 'Two halves, two pitches' })).toBe('Series 12 · Two halves, two pitches');
  expect(placeLabel({ series: 3, song: 'frere-jacques', name: 'Frère Jacques' })).toBe('Song · Frère Jacques');
});

test('resetProgress clears the marks and puts the learner at series 1, keeping every other setting, across a restart', async () => {
  const { storage } = fakeStorage();
  const store = settingsStore(storage);
  const kept = { instrument: 'mandolin', songKey: 'D', speed: 0.5 as const, click: true, colourblindSafe: true, leadIn: 'two' as const };
  await store.update({ ...kept, series: 3, song: 'frere-jacques', group: 2, gotIt: [{ series: 1, song: null }] });
  await store.resetProgress();
  expect(store.get()).toEqual({ ...DEFAULT_SETTINGS, ...kept });
  const restarted = settingsStore(storage);
  await restarted.restore();
  expect(restarted.get()).toEqual({ ...DEFAULT_SETTINGS, ...kept });
});

test("a stem's place starts at the side and is kept for each pack apart, across a restart, the progress untouched", async () => {
  const [oval4, oval3] = BUNDLED_PACKS;
  const { storage, items } = fakeStorage();
  const store = settingsStore(storage);
  await store.update({ series: 3, group: 1 });
  for (const pack of BUNDLED_PACKS) expect(stemPlaceOf(store.get(), pack)).toBe('side');
  await store.update({ stems: { [oval4.manifest.id]: 'middle' } });
  const restarted = settingsStore(fakeStorage(items).storage);
  await restarted.restore();
  expect(stemPlaceOf(restarted.get(), oval4)).toBe('middle');
  expect(stemPlaceOf(restarted.get(), oval3)).toBe('side');
  expect(restarted.get()).toMatchObject({ series: 3, group: 1 });
});

test("a kept stem's place the pack no longer offers falls back to the pack's own, and one that is no place is dropped", () => {
  const [oval4] = BUNDLED_PACKS;
  const kept = readSettings(JSON.stringify({ stems: { [oval4.manifest.id]: 'side', other: 'top', odd: 3 } }));
  expect(kept.stems).toEqual({ [oval4.manifest.id]: 'side' });
  const withStems = (stems: typeof oval4.notation.stems) => ({ ...oval4, notation: { ...oval4.notation, stems } });
  expect(stemPlaceOf(kept, withStems({ own: 'middle', choosable: false }))).toBe('middle');
  expect(stemPlaceOf(kept, withStems({ own: null, choosable: false }))).toBeUndefined();
  // With no place kept either, a pack with no choice keeps its own.
  expect(stemPlaceOf(DEFAULT_SETTINGS, withStems({ own: 'middle', choosable: false }))).toBe('middle');
  for (const stems of ['side', ['side'], null]) expect(readSettings(JSON.stringify({ stems })).stems).toEqual({});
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

// A teacher's program's progress (session 130), kept by its title apart from the training program's.

/** Settings as the last build stored them: the training program's progress, no teacher's program. */
const LAST_BUILD = JSON.stringify({
  mode: 'program',
  series: 3,
  song: null,
  group: 1,
  instrument: 'mandolin',
  gotIt: [
    { series: 1, song: null },
    { series: 2, song: null },
  ],
});

test("settings stored by the last build load with their progress, and no teacher's program's", async () => {
  const read = readSettings(LAST_BUILD);
  expect(read).toMatchObject({ mode: 'program', series: 3, song: null, group: 1, instrument: 'mandolin', programs: {} });
  expect(read.gotIt).toEqual([
    { series: 1, song: null },
    { series: 2, song: null },
  ]);
  const store = settingsStore(fakeStorage({ settings: LAST_BUILD }).storage);
  await store.restore();
  expect(store.get()).toEqual(read);
});

test("the teacher's mode is kept and read back", () => {
  expect(readSettings(JSON.stringify({ mode: 'teacher' })).mode).toBe('teacher');
});

test("a teacher's program's progress is kept and read back by its title, a second program's apart", async () => {
  const { storage } = fakeStorage();
  const store = settingsStore(storage);
  expect(programProgress(store.get(), 'Octaves')).toEqual(NEW_PROGRESS);
  await store.update({ mode: 'teacher' });
  await store.updateProgram('Octaves', { series: 3, group: 1 });
  await store.updateProgram('Octaves', { gotIt: [1, 2] });
  await store.updateProgram('Week 3', { series: 4 });
  const restarted = settingsStore(storage);
  await restarted.restore();
  expect(restarted.get().mode).toBe('teacher');
  expect(programProgress(restarted.get(), 'Octaves')).toEqual({ series: 3, group: 1, gotIt: [1, 2] });
  expect(programProgress(restarted.get(), 'Week 3')).toEqual({ series: 4, group: 0, gotIt: [] });
});

test("got it in a teacher's program leaves the training program's progress alone", async () => {
  const store = settingsStore(fakeStorage({ settings: LAST_BUILD }).storage);
  await store.restore();
  const before = store.get();
  await store.updateProgram('Octaves', { series: 1, gotIt: [1] });
  const { programs, ...rest } = store.get();
  const { programs: _none, ...was } = before;
  expect(rest).toEqual(was);
  expect(programs).toEqual({ Octaves: { series: 1, group: 0, gotIt: [1] } });
});

test("a reset clears only the chosen program's progress", async () => {
  const store = settingsStore(fakeStorage({ settings: LAST_BUILD }).storage);
  await store.restore();
  await store.updateProgram('Octaves', { series: 3, gotIt: [1, 2] });
  await store.updateProgram('Week 3', { series: 2, gotIt: [1] });

  // A teacher's program chosen: its own progress alone.
  await store.resetProgress('Octaves');
  expect(programProgress(store.get(), 'Octaves')).toEqual(NEW_PROGRESS);
  expect(programProgress(store.get(), 'Week 3')).toEqual({ series: 2, group: 0, gotIt: [1] });
  expect(store.get()).toMatchObject({ series: 3, group: 1 });
  expect(store.get().gotIt).toHaveLength(2);

  // The training program chosen: its own, the teacher's programs' kept.
  await store.resetProgress();
  expect(store.get()).toMatchObject({ series: 1, song: null, group: 0, gotIt: [] });
  expect(programProgress(store.get(), 'Week 3')).toEqual({ series: 2, group: 0, gotIt: [1] });
});

test("readSettings drops unreadable teacher's programs' progress and takes the default for each bad value", () => {
  expect(readSettings(JSON.stringify({ programs: 'Octaves' })).programs).toEqual({});
  expect(readSettings(JSON.stringify({ programs: [{ series: 1 }] })).programs).toEqual({});
  expect(
    readSettings(
      JSON.stringify({
        programs: {
          Octaves: { series: 3, group: 2, gotIt: [1, 2, 2, 'three', -1, 1.5] },
          Bad: 'got it',
          Empty: null,
          Odd: { series: 'two', group: -1, gotIt: 'all' },
        },
      }),
    ).programs,
  ).toEqual({
    Octaves: { series: 3, group: 2, gotIt: [1, 2] },
    Odd: { series: null, group: 0, gotIt: [] },
  });
});
