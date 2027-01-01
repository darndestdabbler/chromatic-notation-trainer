import type { PickedFile } from '../src/files/pickFiles';
import { programStore, linkName } from '../src/program/programStore';
import type { KeyValueStorage } from '../src/settings/settingsStore';

const GOOD = [
  '%%program-title Octaves',
  '',
  'X:1',
  'T:Over middle C',
  '%%series bars',
  'M:4/4',
  'L:1/4',
  'K:C',
  'A, B, C D | E F G A |]',
  '',
  'X:2',
  'T:A tune',
  'M:4/4',
  'L:1/4',
  'K:C',
  'C D E F | G4 |]',
].join('\n');

const OTHER = GOOD.replace('Octaves', 'Week 3');

/** Line 10 is the tune X:4 with no T:. */
const BAD = [
  '%%program-title Week 3',
  '',
  'X:1',
  'T:One',
  'M:4/4',
  'L:1/4',
  'K:C',
  'C D E F |]',
  '',
  'X:4',
  'M:4/4',
  'L:1/4',
  'K:C',
  'C D E F |]',
].join('\n');

const LINK = 'https://notationtrainer.darndestdabbler.org/programs/octaves.abc';

function fakeStorage() {
  const items: Record<string, string> = {};
  const storage: KeyValueStorage = {
    getItem: async (key) => items[key] ?? null,
    setItem: async (key, value) => void (items[key] = value),
  };
  return { storage, items };
}

/** A fake fetch: the link gives the good program, anything else fails as the network would. */
const online = jest.fn(async (url: string) => {
  if (url === LINK) return GOOD;
  throw new Error('status 404');
});
const offline = jest.fn(async () => {
  throw new Error('Network request failed');
});

/** A picker that gives a file of that name and text, or nothing (cancelled). */
const picker = (name?: string, text = GOOD) =>
  jest.fn(async (): Promise<PickedFile | null> => (name ? { name, read: async () => text } : null));

test('the store starts with no program and no fault', () => {
  const store = programStore(fakeStorage().storage, online, picker());
  expect(store.get()).toEqual({ open: null, fault: null, opening: false });
});

test('a program opened from a file is open and kept', async () => {
  const { storage, items } = fakeStorage();
  const store = programStore(storage, online, picker('octaves.abc'));
  const listener = jest.fn();
  store.subscribe(listener);
  await store.openFile();
  const { open, fault } = store.get();
  expect(fault).toBeNull();
  expect(open?.program.title).toBe('Octaves');
  expect(open?.program.series.map((s) => [s.number, s.name, s.kind])).toEqual([
    [1, 'Over middle C', 'bars'],
    [2, 'A tune', 'score'],
  ]);
  expect(open).toMatchObject({ name: 'octaves.abc', link: null, source: GOOD });
  expect(typeof open?.opened).toBe('number');
  expect(listener).toHaveBeenCalled();
  expect(JSON.parse(items.program)).toMatchObject({ source: GOOD, name: 'octaves.abc', link: null });
});

test('a program opened from a link is fetched, open, kept, and restored again offline', async () => {
  const { storage } = fakeStorage();
  const store = programStore(storage, online, picker());
  const opening = store.openLink(` ${LINK} `);
  expect(store.get().opening).toBe(true);
  await opening;
  expect(online).toHaveBeenCalledWith(LINK);
  expect(store.get().open).toMatchObject({ name: 'octaves.abc', link: LINK });

  // The next start, with no network: the kept program opens from its kept text.
  const again = programStore(storage, offline, picker());
  await again.restore();
  expect(offline).not.toHaveBeenCalled();
  expect(again.get().open?.program.title).toBe('Octaves');
  expect(again.get().open).toMatchObject({ name: 'octaves.abc', link: LINK, opened: store.get().open!.opened });
});

test('a bad program is refused with its words, its line and its neighbours, the open program staying', async () => {
  const { storage, items } = fakeStorage();
  const store = programStore(storage, online, picker('octaves.abc'));
  await store.openFile();
  const kept = items.program;

  const bad = programStore(storage, online, picker('week-3.abc', BAD));
  await bad.restore();
  await bad.openFile();
  const { open, fault, opening } = bad.get();
  expect(opening).toBe(false);
  expect(open?.program.title).toBe('Octaves');
  expect(fault).toEqual({
    name: 'week-3.abc',
    line: 10,
    words: "the tune X:4 has no T:, its name: write T: and the series' name before K:",
    lines: [
      { number: 9, text: '' },
      { number: 10, text: 'X:4' },
      { number: 11, text: 'M:4/4' },
    ],
  });
  expect(items.program).toBe(kept);

  // Another program opening clears the fault.
  await programStore(storage, online, picker()).openLink(LINK);
  const next = programStore(storage, online, picker('week-3.abc', OTHER));
  await next.openFile();
  expect(next.get().fault).toBeNull();
  expect(next.get().open?.program.title).toBe('Week 3');
});

test("the ABC reader's own fault is shown with its line, its column and its text", async () => {
  const store = programStore(fakeStorage().storage, online, picker('chords.abc', GOOD.replace('C D E F', '[CEG] D E F')));
  await store.openFile();
  const { fault } = store.get();
  expect(fault?.line).toBe(16);
  expect(fault?.words).toMatch(/^column 1, "\[CEG\]": .*chords are not supported yet/);
  expect(fault?.lines.map((l) => l.number)).toEqual([15, 16]);
});

test('a file whose name does not end in .abc is refused, unread', async () => {
  const read = jest.fn(async () => GOOD);
  const store = programStore(fakeStorage().storage, online, async () => ({ name: 'notes.txt', read }));
  await store.openFile();
  expect(read).not.toHaveBeenCalled();
  expect(store.get().open).toBeNull();
  expect(store.get().fault).toEqual({
    name: 'notes.txt',
    line: null,
    words: 'is not an .abc file: choose a program file, whose name ends in .abc',
    lines: [],
  });
});

test('a cancelled pick changes nothing', async () => {
  const store = programStore(fakeStorage().storage, online, picker());
  await store.openFile();
  expect(store.get()).toEqual({ open: null, fault: null, opening: false });
});

test('a link that cannot be fetched is refused in words', async () => {
  const store = programStore(fakeStorage().storage, online, picker());
  await store.openLink('https://example.org/programs/missing.abc');
  expect(store.get().open).toBeNull();
  expect(store.get().fault).toEqual({
    name: 'missing.abc',
    line: null,
    words: 'could not be fetched (status 404): check the link and the connection',
    lines: [],
  });
});

test('dismiss clears the fault and leaves the program', async () => {
  const { storage } = fakeStorage();
  const store = programStore(storage, online, picker('week-3.abc', BAD));
  await store.openLink(LINK);
  await store.openFile();
  expect(store.get().fault).not.toBeNull();
  store.dismiss();
  expect(store.get().fault).toBeNull();
  expect(store.get().open?.program.title).toBe('Octaves');
});

test('remove takes the program away and out of storage', async () => {
  const { storage } = fakeStorage();
  const store = programStore(storage, online, picker());
  await store.openLink(LINK);
  await store.remove();
  expect(store.get()).toEqual({ open: null, fault: null, opening: false });
  const again = programStore(storage, online, picker());
  await again.restore();
  expect(again.get().open).toBeNull();
});

test('a restore overtaken by an open does not undo it', async () => {
  const { storage } = fakeStorage();
  await programStore(storage, online, picker('week-3.abc', OTHER)).openFile();
  const store = programStore(storage, online, picker());
  const restoring = store.restore();
  await store.openLink(LINK);
  await restoring;
  expect(store.get().open?.program.title).toBe('Octaves');
});

test('a kept program that no longer reads is not restored', async () => {
  const { storage, items } = fakeStorage();
  items.program = JSON.stringify({ source: BAD, name: 'week-3.abc', link: null, opened: 0 });
  const store = programStore(storage, online, picker());
  await store.restore();
  expect(store.get().open).toBeNull();
});

test("a link's name is its last part, decoded", () => {
  expect(linkName(LINK)).toBe('octaves.abc');
  expect(linkName('https://example.org/a/week%203.abc?dl=1')).toBe('week 3.abc');
});
