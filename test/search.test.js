import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { load } from '../scripts/load.js';
import { pages } from '../scripts/pages.js';
import { KEY, changed } from '../scripts/tell-search-engines.js';
import { SITE } from '../src/links.js';

const entry = (id, more = {}) => ({ id, name: id, ...more });

test('search engines hear about new, changed and removed pages, and nothing else', () => {
  const before = [entry('linux/a'), entry('linux/b'), entry('linux/c')];
  const after = [entry('linux/a'), entry('linux/b', { note: 'New.' }), entry('linux/d')];
  assert.deepEqual(changed(before, after), ['', 'linux/b/', 'linux/d/', 'linux/c/'].map((p) => SITE + p));
  assert.deepEqual(changed(before, before), []);
  assert.deepEqual(changed(null, [entry('linux/a')]), ['', 'add/', 'tasks/', 'linux/a/'].map((p) => SITE + p));
});

test('the website holds the file that proves who sends the list', () => {
  assert.equal(readFileSync(new URL(`../site/${KEY}.txt`, import.meta.url), 'utf8'), KEY);
});

test('the sitemap names every page, and every page has a picture to share', () => {
  const { entries } = load();
  const made = new Map(pages(entries, '<!-- list -->'));
  const listed = [...made.get('sitemap.xml').matchAll(/<loc>(.+?)<\/loc>/g)].map((m) => m[1]);
  assert.deepEqual(listed, ['', 'add/', 'tasks/', ...entries.map((e) => `${e.id}/`)].map((p) => SITE + p));
  for (const e of entries) assert.match(made.get(`${e.id}/index.html`), /<meta property="og:image" content="https:\/\/matrixlolz\.github\.io\/canistopit\/card\.png">/);
});
