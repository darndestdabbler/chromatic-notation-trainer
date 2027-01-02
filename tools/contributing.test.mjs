// What a contributor is told, held to what the repository does: the workflow
// that tests a pull request runs the suites of dabbler.yaml, CONTRIBUTING.md
// lists them, and the links of the documents lead somewhere. The two YAML files
// are read as text, line by line, so no YAML library is needed.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { marked } from 'marked';

import { REF } from '../packages/packs/build.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (file) => readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n');

/** Every [name, value] of a `- name:` line and the `key:` line straight after it, in order. */
const named = (file, key) => [...read(file).matchAll(new RegExp(`^ *- name: (.+)\\n *${key}: (.+)$`, 'gm'))].map((m) => [m[1], m[2]]);

const WORKFLOW = '.github/workflows/tests.yml';
const suites = named('dabbler.yaml', 'command');
/** The suite the maintainer runs: it needs LilyPond, Python and the engine's checkout. */
const BY_HAND = 'core-oracle';

test('the workflow runs every suite but core-oracle, with its command, and no other', () => {
  assert.ok(suites.some(([name]) => name === BY_HAND));
  const steps = named(WORKFLOW, 'run');
  assert.deepEqual(steps.slice(0, 2).map(([, run]) => run), ['npm ci', 'npx playwright install --with-deps chromium']);
  assert.deepEqual(steps.slice(2), suites.filter(([name]) => name !== BY_HAND));
  assert.equal(read(WORKFLOW).match(/\brun: /g).length, steps.length, 'every command is a named step');
});

test('the workflow runs on every pull request and every push to main', () => {
  assert.match(read(WORKFLOW), /^on:\n  pull_request:\n  push:\n    branches: \[main\]\n\n/m);
});

test('the workflow runs on a named Ubuntu release, never ubuntu-latest', () => {
  const runners = [...read(WORKFLOW).matchAll(/^ *runs-on: (.+)$/gm)].map((m) => m[1]);
  assert.ok(runners.length > 0);
  for (const runner of runners) assert.match(runner, /^ubuntu-\d\d\.\d\d$/);
});

test('the workflow checks the Configurator out at the release the packs are built from', () => {
  assert.ok(read(WORKFLOW).includes(`repository: darndestdabbler/chromatic-notation-configurator\n          ref: ${REF}\n`));
});

/** A Markdown file's tokens of one type, at any depth. */
function tokens(file, type) {
  const found = [];
  marked.walkTokens(marked.lexer(read(file)), (token) => {
    if (token.type === type) found.push(token);
  });
  return found;
}

/** A heading's address, as GitHub makes it. */
const slug = (heading) => heading.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replaceAll(' ', '-');

test('CONTRIBUTING.md has its seven headings, in order, and lists them at the top', () => {
  const headings = tokens('CONTRIBUTING.md', 'heading').filter((h) => h.depth === 2).map((h) => h.text);
  assert.deepEqual(headings, [
    'Where to ask, and where to report',
    'The license: CC0 1.0',
    'Setting up',
    'Running the tests',
    'Adding a test',
    'How the maintainer would have the work done',
    'A pull request from outside',
  ]);
  const contents = tokens('CONTRIBUTING.md', 'link').slice(0, headings.length);
  assert.deepEqual(contents.map((l) => [l.text, l.href]), headings.map((h) => [h, `#${slug(h)}`]));
});

test("CONTRIBUTING.md's table has every suite, with its command, and says which CI runs", () => {
  const table = tokens('CONTRIBUTING.md', 'table').find((t) => t.header[0].text === 'Suite');
  assert.deepEqual(
    table.rows.map(([name, , ci, command]) => [name.text, command.text, ci.text.startsWith('Yes')]),
    suites.map(([name, command]) => [`\`${name}\``, `\`${command}\``, name !== BY_HAND]),
  );
});

test('CONTRIBUTING.md names the three things the preference asks, and that it is no condition', () => {
  const section = read('CONTRIBUTING.md').split('## How the maintainer would have the work done\n')[1].split('\n## ')[0];
  for (const thing of ['strongly prefers', 'cross-verified by another AI agent', 'covered by automated tests', 'sufficiently documented', 'not a condition']) {
    assert.ok(section.includes(thing), thing);
  }
});

const DOCUMENTS = ['README.md', 'CONTRIBUTING.md', 'CODE_OF_CONDUCT.md', 'SECURITY.md', 'AGENTS.md', 'docs/maintaining.md', '.github/pull_request_template.md'];
/** A file of this repository, by its address on GitHub. */
const OWN = 'https://github.com/darndestdabbler/chromatic-notation-trainer/blob/main/';

test('every link to a file of this repository leads to one that is there, and to a heading in it', () => {
  for (const document of DOCUMENTS) {
    for (const { href } of [...tokens(document, 'link'), ...tokens(document, 'image')]) {
      const own = href.startsWith(OWN);
      if (!own && /^[a-z]+:/.test(href)) continue; // another site: the suite asks nothing of the network
      const [file, fragment] = (own ? href.slice(OWN.length) : href).split('#');
      const target = file ? path.join(own ? '' : path.dirname(document), file) : document;
      assert.ok(existsSync(path.join(root, target)), `${document}: ${href}`);
      if (fragment) assert.ok(tokens(target, 'heading').some((h) => slug(h.text) === fragment), `${document}: ${href}`);
    }
  }
});
