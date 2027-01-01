import appJson from '../app.json';
import { redirectSystemPath } from '../src/app/+native-intent';

const redirect = (path: string, initial = true) => redirectSystemPath!({ path, initial });

test('a link to an .abc file is redirected to the practice screen, the link kept whole as its program', () => {
  const link = 'https://notationtrainer.darndestdabbler.org/programs/octaves.abc';
  expect(redirect(link)).toBe(`/?program=${encodeURIComponent(link)}`);
  const withQuery = 'http://example.org/a.b/Week%203.ABC?dl=1#top';
  expect(redirect(withQuery, false)).toBe(`/?program=${encodeURIComponent(withQuery)}`);
  expect(decodeURIComponent((redirect(withQuery) as string).slice('/?program='.length))).toBe(withQuery);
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
  const filters = appJson.expo.android.intentFilters;
  expect(filters).toHaveLength(1);
  const [filter] = filters;
  expect(filter.action).toBe('VIEW');
  expect(filter.category).toEqual(['BROWSABLE', 'DEFAULT']);
  expect(new Set(filter.data.map((d) => d.scheme))).toEqual(new Set(['http', 'https']));
  expect(filter.data.every((d) => d.host === '*')).toBe(true);
  // Android reads the pattern's backslashes doubled: `.*\\.abc` in the manifest matches a path ending in .abc.
  expect(filter.data.map((d) => d.pathPattern)).toContain('.*\\\\.abc');
});
