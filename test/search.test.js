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
  assert.deepEqual(changed(null, [entry('linux/a')]), ['', 'check/', 'add/', 'tasks/', 'linux/a/'].map((p) => SITE + p));
});

test('the website holds the file that proves who sends the list', () => {
  assert.equal(readFileSync(new URL(`../site/${KEY}.txt`, import.meta.url), 'utf8'), KEY);
});

test('every page says whether you can stop it in words too, and leads on to another search', () => {
  const list = new Map(pages([{ ...load().entries.find((e) => e.units), id: 'linux/a', stop: 'yes' }], '<!-- list -->'));
  assert.match(list.get('index.html'), /<span class="dot yes" role="img" aria-label="Yes, you can stop it"><\/span>/);
  assert.match(list.get('linux/a/index.html'), /<a href="\.\.\/\.\.\/">Look up another process<\/a> or <a href="\.\.\/\.\.\/check\/">check your whole computer<\/a>/);
});

test('a page that rests on the list for Windows IoT Enterprise says who that list is for, unless the answer is no', () => {
  const made = new Map(pages(load().entries, '<!-- list -->'));
  const hint = /for devices that do one job\. On your own computer, go by what you would lose\./;
  assert.match(made.get('windows/print-spooler/index.html'), hint);
  assert.doesNotMatch(made.get('windows/sysmain/index.html'), hint);
  assert.doesNotMatch(made.get('windows/onedrive/index.html'), hint);
});

test('the sitemap names every page, and a page has a picture to share and names its writers', () => {
  const { entries } = load();
  const made = new Map(pages(entries, '<!-- list -->'));
  const listed = [...made.get('sitemap.xml').matchAll(/<loc>(.+?)<\/loc>/g)].map((m) => m[1]);
  assert.deepEqual(listed, ['', 'check/', 'add/', 'tasks/', ...entries.map((e) => `${e.id}/`)].map((p) => SITE + p));
  const [written] = pages([{ ...entries[0], by: ['sam', 'kim'] }], '<!-- list -->').filter(([path]) => path === `${entries[0].id}/index.html`);
  assert.match(written[1], /Written by <a href="https:\/\/github\.com\/sam">@sam<\/a>, <a href="https:\/\/github\.com\/kim">@kim<\/a>\./);
  for (const e of entries) assert.match(made.get(`${e.id}/index.html`), /<meta property="og:image" content="https:\/\/matrixlolz\.github\.io\/canistopit\/card\.png">/);
});
