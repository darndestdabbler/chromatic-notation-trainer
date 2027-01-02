import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { buildGuide } from './build-guide.mjs';

const temporary = mkdtempSync(path.join(tmpdir(), 'build-guide-'));
after(() => rmSync(temporary, { recursive: true }));

const guide = fileURLToPath(new URL('../docs/guide/', import.meta.url));
/** The trainer's site, and what it serves, put together as .github/workflows/pages.yml does, but for the web build. */
const SITE = 'https://notationtrainer.darndestdabbler.org/';
const site = path.join(temporary, 'site');
const root = fileURLToPath(new URL('../', import.meta.url));
cpSync(path.join(root, 'site'), site, { recursive: true });
cpSync(path.join(root, 'packages/core/schemas'), path.join(site, 'schemas'), { recursive: true });
cpSync(path.join(root, 'packages/packs/built'), path.join(site, 'packs'), { recursive: true });
const out = path.join(site, 'guide');
buildGuide(out);
const pages = readdirSync(out).filter((file) => file.endsWith('.html'));
const read = (page) => readFileSync(path.join(out, page), 'utf8');
/** Every value of an attribute in a page. */
const values = (html, attribute) => [...html.matchAll(new RegExp(`\\s${attribute}="([^"]*)"`, 'g'))].map((m) => m[1]);
const isExternal = (address) => /^[a-z]+:/.test(address);

test('every source has its page, program-files.html among them', () => {
  const sources = readdirSync(guide).filter((file) => file.endsWith('.md'));
  assert.deepEqual(pages.toSorted(), [...sources.map((file) => file.replace(/\.md$/, '.html')), 'program-files.html'].toSorted());
});

test('each page has its title and lists every page, itself marked', () => {
  for (const page of pages) {
    const html = read(page);
    assert.match(html, /<title>[^<]+<\/title>/);
    for (const other of pages) assert.ok(html.includes(`<li><a href="${other}"`), `${page} does not list ${other}`);
    assert.ok(html.includes(`<a href="${page}" aria-current="page">`), page);
  }
});

test("every page lists Background after With an AI, and the index's table names it", () => {
  for (const page of pages) {
    const listed = [...read(page).matchAll(/<li><a href="([^"]+)"[^>]*>([^<]+)<\/a><\/li>/g)].map((m) => [m[1], m[2]]);
    const ai = listed.findIndex(([href]) => href === 'ai.html');
    assert.deepEqual(listed[ai + 1], ['background.html', 'Background'], page);
  }
  assert.match(read('index.html'), /<td><a href="background\.html">Background<\/a><\/td>/);
});

test('every link between pages leads to a page that is there, and to a heading on it', () => {
  for (const page of pages) {
    for (const href of values(read(page), 'href').filter((h) => !isExternal(h) && h !== '../')) {
      const [file, fragment] = href.split('#');
      const target = file || page;
      assert.ok(pages.includes(target), `${page}: ${href}`);
      if (fragment) assert.ok(values(read(target), 'id').includes(fragment), `${page}: ${href}`);
    }
  }
});

test('every picture is there, and each picture of the guide is shown', () => {
  const shown = pages.flatMap((page) => values(read(page), 'src'));
  for (const src of shown.filter((s) => !isExternal(s))) assert.ok(existsSync(path.join(out, src)), src);
  for (const file of readdirSync(path.join(guide, 'images'))) assert.ok(shown.includes(`images/${file}`), file);
});

/** Every address on the trainer's own site that a text names, in a link, a picture or a prompt. */
const ownAddresses = (text) => (text.match(/https:\/\/notationtrainer\.darndestdabbler\.org\/[^\s"<>)]*/g) ?? []).map((a) => a.replace(/[.,]+$/, ''));

test("every address on the trainer's own site, in the guide and in llms.txt, is a file the site serves, and a heading on it", () => {
  const texts = [...pages.map((page) => [page, read(page)]), ['llms.txt', readFileSync(path.join(site, 'llms.txt'), 'utf8')]];
  for (const [name, text] of texts) {
    for (const address of ownAddresses(text)) {
      if (address === SITE) continue; // the web build, which the workflow puts there
      const [file, fragment] = address.slice(SITE.length).split('#');
      const served = path.join(site, file, file.endsWith('/') ? 'index.html' : '');
      assert.ok(existsSync(served) && statSync(served).isFile(), `${name}: ${address}`);
      if (fragment) assert.ok(values(readFileSync(served, 'utf8'), 'id').includes(fragment), `${name}: ${address}`);
    }
  }
});

test('llms.txt leads to the two pages for it, the formats, the examples and the three other tools', () => {
  const text = readFileSync(path.join(site, 'llms.txt'), 'utf8');
  for (const address of ['guide/make-your-own.html', 'guide/ai.html', 'guide/program-files.html', 'schemas/']) assert.ok(text.includes(`(${SITE}${address})`), address);
  for (const program of readdirSync(path.join(site, 'programs'))) assert.ok(text.includes(`(${SITE}programs/${program})`), program);
  for (const tool of ['inkscape-music-glyph-toolkit/', 'configurator.darndestdabbler.org/guide/', 'lilypond-chromatic-notation-base/']) assert.ok(text.includes(tool), tool);
});

/** British spellings the site, which is in American English, does not use. */
const BRITISH = /\w*(?:colour|practis|grey|centre|centring|favour|licence|neighbour|metre\b|towards|learnt)\w*/gi;

test('the guide and llms.txt are in American English, outside code', () => {
  const withoutCode = (html) => html.replace(/<pre>[^]*?<\/pre>|<code>[^]*?<\/code>/g, '');
  for (const page of pages) assert.deepEqual(withoutCode(read(page)).match(BRITISH) ?? [], [], page);
  assert.deepEqual(readFileSync(path.join(site, 'llms.txt'), 'utf8').match(BRITISH) ?? [], [], 'llms.txt');
});

test('a link to a file that is not a page, and a picture that is not there, are refused by name', () => {
  const source = path.join(temporary, 'page.md');
  const build = (markdown) => {
    writeFileSync(source, markdown);
    buildGuide(path.join(temporary, 'refused'), [{ source, name: 'Page' }]);
  };
  assert.throws(() => build('# Page\n\n[There](missing.md#part)'), /page\.md: missing\.md#part is not a page of the guide/);
  assert.throws(() => build('# Page\n\n![There](images/missing.png)'), /page\.md: images\/missing\.png is not there/);
});
