#!/usr/bin/env node
// Builds the trainer's guide, docs/guide/*.md and docs/program-files.md, into
// the HTML pages the site serves at
// https://notationtrainer.darndestdabbler.org/guide/. The Pages workflow runs
// it; the pages are not committed.
//
//   node tools/build-guide.mjs _site/guide     write the pages there
//
// A link to another source becomes a link to its page, and the pictures are
// copied beside the pages at the addresses the Markdown gives them. A link to
// a Markdown file that is not a page, or to a picture that is not there, is
// refused by name.

import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { Marked, Renderer } from 'marked';

const DOCS = fileURLToPath(new URL('../docs/', import.meta.url));

/** The guide's pages, in the order each page lists them: the Markdown each is made from, and its name in the list. */
export const PAGES = [
  { source: path.join(DOCS, 'guide/index.md'), name: 'Start here' },
  { source: path.join(DOCS, 'guide/practice.md'), name: 'Practising' },
  { source: path.join(DOCS, 'guide/settings.md'), name: 'Settings' },
  { source: path.join(DOCS, 'guide/instruments.md'), name: 'Instruments and Touch' },
  { source: path.join(DOCS, 'guide/packs.md'), name: 'Notation packs' },
  { source: path.join(DOCS, 'guide/privacy.md'), name: 'Privacy and licences' },
  { source: path.join(DOCS, 'guide/make-your-own.md'), name: 'Make your own' },
  { source: path.join(DOCS, 'guide/ai.md'), name: 'With an AI' },
  { source: path.join(DOCS, 'guide/background.md'), name: 'Background' },
  { source: path.join(DOCS, 'program-files.md'), name: 'Writing a program' },
];

/** The file a source is built into: practice.html for practice.md. */
const pageOf = (source) => `${path.basename(source, '.md')}.html`;

/** A heading's id, as GitHub makes it, so a link to it works there and here. */
const idOf = (text) => text.toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, '').replaceAll(' ', '-');

/** Whether an address leads off the page's own site: it has a scheme, as https: has. */
const isExternal = (href) => /^[a-z][a-z0-9+.-]*:/i.test(href);

/** Builds `pages` into the directory `out`. */
export function buildGuide(out, pages = PAGES) {
  mkdirSync(out, { recursive: true });
  for (const page of pages) {
    const { html, pictures } = render(page.source, pages);
    writeFileSync(path.join(out, pageOf(page.source)), template(page, html, pages));
    for (const picture of pictures) cpSync(path.resolve(path.dirname(page.source), picture), path.join(out, picture));
  }
}

/** A source as HTML, and the pictures it shows, as it addresses them. */
function render(source, pages) {
  const refuse = (href, why) => {
    throw new Error(`${path.basename(source)}: ${href} ${why}`);
  };
  const beside = (href) => path.resolve(path.dirname(source), href);
  const pictures = [];
  const marked = new Marked({
    walkTokens(token) {
      if (token.type === 'link' && !isExternal(token.href)) {
        const [file, fragment] = token.href.split('#');
        if (!file.endsWith('.md')) return;
        if (!pages.some((p) => p.source === beside(file))) refuse(token.href, 'is not a page of the guide');
        token.href = pageOf(file) + (fragment ? `#${fragment}` : '');
      }
      if (token.type === 'image' && !isExternal(token.href)) {
        if (!existsSync(beside(token.href))) refuse(token.href, 'is not there');
        pictures.push(token.href);
      }
    },
    renderer: {
      heading({ tokens, depth, text }) {
        return `<h${depth} id="${idOf(text)}">${this.parser.parseInline(tokens)}</h${depth}>\n`;
      },
      // A table wider than a phone's screen scrolls sideways by itself.
      table(token) {
        return `<div class="table" tabindex="0">${Renderer.prototype.table.call(this, token)}</div>\n`;
      },
    },
  });
  const html = marked.parse(readFileSync(source, 'utf8'));
  return { html, pictures };
}

/** The one template: the list of pages, then the page. */
function template(page, html, pages) {
  const list = pages
    .map((p) => `<li><a href="${pageOf(p.source)}"${p === page ? ' aria-current="page"' : ''}>${p.name}</a></li>`)
    .join('\n        ');
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <title>${page.name} · Chromatic Notation Trainer guide</title>
  <style>
    :root {
      --bg: #fbfaf7;
      --text: #1f1d1a;
      --muted: #5c5750;
      --accent: #2f5f8a;
      --rule: #e2ddd4;
      --shade: #e7eef5;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #16181b;
        --text: #ebe8e3;
        --muted: #a7a29a;
        --accent: #8fbbe3;
        --rule: #33363b;
        --shade: #22303d;
      }
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: var(--bg);
      color: var(--text);
      font: 1.0625rem/1.6 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    }
    nav, main { max-width: 44rem; margin: 0 auto; padding: 0 1rem; }
    nav { padding-top: 1.5rem; font-size: 0.95rem; }
    nav ul {
      display: flex;
      flex-wrap: wrap;
      gap: 0.4rem;
      margin: 0.75rem 0 0;
      padding: 0 0 1rem;
      border-bottom: 1px solid var(--rule);
      list-style: none;
    }
    nav li a { display: block; padding: 0.25rem 0.75rem; border-radius: 999px; text-decoration: none; }
    nav li a[aria-current] { background: var(--shade); font-weight: 600; }
    main { padding-top: 1.5rem; padding-bottom: 3rem; overflow-wrap: break-word; }
    h1 { margin: 0 0 0.75rem; font-size: clamp(1.75rem, 6vw, 2.5rem); line-height: 1.15; }
    h2 { margin: 2.5rem 0 0.75rem; line-height: 1.25; }
    h3 { margin: 2rem 0 0.5rem; line-height: 1.3; }
    p { margin: 0 0 1rem; }
    a { color: var(--accent); }
    ul, ol { padding-left: 1.5rem; }
    main li { margin: 0.4rem 0; }
    img {
      display: block;
      width: 100%;
      max-width: 20rem;
      height: auto;
      margin: 1.5rem auto;
      border: 1px solid var(--rule);
      border-radius: 0.75rem;
    }
    .table { margin: 0 0 1rem; overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 0.95rem; }
    th, td { padding: 0.5rem 0.75rem 0.5rem 0; border-bottom: 1px solid var(--rule); text-align: left; vertical-align: top; }
    th { color: var(--muted); font-size: 0.85rem; }
    td img { width: 13rem; margin: 0; }
    code { padding: 0.1em 0.3em; border-radius: 0.25rem; background: var(--shade); font-size: 0.9em; }
    pre { padding: 0.75rem 1rem; border-radius: 0.5rem; background: var(--shade); overflow-x: auto; line-height: 1.45; }
    pre code { padding: 0; background: none; }
    .language-text { white-space: pre-wrap; }
  </style>
</head>
<body>
  <nav aria-label="The guide">
    <a href="../">Chromatic Notation Trainer</a>
    <ul>
        ${list}
    </ul>
  </nav>
  <main>
${html}
  </main>
</body>
</html>
`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = process.argv[2];
  if (!out) {
    console.error('Usage: node tools/build-guide.mjs <the directory to write the pages to>');
    process.exit(1);
  }
  buildGuide(out);
}
