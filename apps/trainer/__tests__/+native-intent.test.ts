import appJson from '../app.json';
import { redirectSystemPath } from '../src/app/+native-intent';

/** app.json's intent filters, each datum with what it may say. */
const filters: { action: string; category: string[]; data: { scheme: string; host?: string; mimeType?: string; pathPattern?: string }[] }[] =
  appJson.expo.android.intentFilters;
const redirect = (path: string, initial = true) => redirectSystemPath!({ path, initial });

test('a link to an .abc file is redirected to the practice screen, the link kept whole as its program', () => {
  const link = 'https://notationtrainer.darndestdabbler.org/programs/octaves.abc';
  expect(redirect(link)).toBe(`/?program=${encodeURIComponent(link)}`);
  const withQuery = 'http://example.org/a.b/Week%203.ABC?dl=1#top';
  expect(redirect(withQuery, false)).toBe(`/?program=${encodeURIComponent(withQuery)}`);
  expect(decodeURIComponent((redirect(withQuery) as string).slice('/?program='.length))).toBe(withQuery);
});

test('a .json file on the phone is redirected to the pack screen, its address kept whole', () => {
  for (const file of [
    'content://com.android.externalstorage.documents/document/primary%3ADownload%2Fmy%20notation.json',
    'content://media/external/file/123',
  ]) {
    const path = redirect(file, false) as string;
    expect(path).toMatch(/^\/pack\?file=[^&?#]+$/);
    // As expo-router reads it: once from the path, and once more in useLocalSearchParams.
    expect(decodeURIComponent(new URLSearchParams(path.slice('/pack?'.length)).get('file')!)).toBe(file);
  }
});

test('every other path is left as it is', () => {
  for (const path of [
    '/',
    '/settings',
    'chromatic-notation-trainer://pack',
    'https://notationtrainer.darndestdabbler.org/',
    'https://example.org/notes.abcd',
    'https://example.org/abc',
    'file:///sdcard/Download/octaves.abc',
  ]) {
    expect(redirect(path)).toBe(path);
  }
});

test("app.json's intent filter sends a tapped link to an .abc file, http or https, on any host, to the trainer", () => {
  const [filter] = filters;
  expect(filter.action).toBe('VIEW');
  expect(filter.category).toEqual(['BROWSABLE', 'DEFAULT']);
  expect(new Set(filter.data.map((d) => d.scheme))).toEqual(new Set(['http', 'https']));
  expect(filter.data.every((d) => d.host === '*')).toBe(true);
  // Android reads the pattern's backslashes doubled: `.*\\.abc` in the manifest matches a path ending in .abc.
  expect(filter.data.map((d) => d.pathPattern)).toContain('.*\\\\.abc');
});

/** Whether Android's pattern (`.`, `*` and `\\\\` before a literal), which goes no way back, matches the whole path. */
const matches = (pattern: string, path: string) => {
  const parts = pattern.match(/\\\\.|\.\*|./g)!;
  let at = 0;
  parts.forEach((part, i) => {
    if (part === '.*') {
      const next = parts[i + 1]?.slice(-1);
      while (at < path.length && path[at] !== next) at++;
    } else at = path[at] === part.slice(-1) ? at + 1 : Infinity;
  });
  return at === path.length;
};

test("app.json's other filters send a .json file opened on the phone: by its type, or by its name where the phone knows no type for it", () => {
  const [, byType, byName, ...rest] = filters;
  expect(rest).toEqual([]);
  expect(byType).toEqual({ action: 'VIEW', category: ['DEFAULT'], data: [{ scheme: 'content', mimeType: 'application/json' }] });
  expect(byName).toMatchObject({ action: 'VIEW', category: ['DEFAULT'] });
  expect(byName.data.every((d) => d.scheme === 'content' && d.host === '*' && d.mimeType === '*/*')).toBe(true);
  const sent = (path: string) => byName.data.some((d) => matches(d.pathPattern!, path));
  expect(sent('/document/primary:Download/kites.json')).toBe(true);
  expect(sent('/device_storage/Download/kites.v2.json')).toBe(true);
  expect(sent('/document/primary:Download/film.mp4')).toBe(false);
  expect(sent('/external/file/123')).toBe(false);
});
