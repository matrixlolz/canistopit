// Bundles entries/ into dist/entries.json and dist/entries.js for the package, and dist/site/ for the website.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadChecked } from './check.js';
import { loadRules } from './load.js';
import { pages } from './pages.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const entries = loadChecked();
const json = JSON.stringify({ license: 'MIT', entries });
rmSync(`${root}dist`, { recursive: true, force: true });
mkdirSync(`${root}dist/site`, { recursive: true });
writeFileSync(`${root}dist/entries.json`, json);
writeFileSync(`${root}dist/entries.js`, `export const entries = ${JSON.stringify(entries)};\n`);
cpSync(`${root}site`, `${root}dist/site`, { recursive: true });
writeFileSync(`${root}dist/site/entries.json`, json);
writeFileSync(`${root}dist/site/rules.json`, JSON.stringify(loadRules()));
for (const f of ['check.js', 'draft.js', 'links.js', 'lookup.js', 'parse.js', 'steps.js', 'tasks.js', 'words.js']) cpSync(`${root}src/${f}`, `${root}dist/site/${f}`);
for (const [path, contents] of pages(entries, readFileSync(`${root}site/index.html`, 'utf8'))) {
  mkdirSync(dirname(`${root}dist/site/${path}`), { recursive: true });
  writeFileSync(`${root}dist/site/${path}`, contents);
}
console.log(`Built ${entries.length} entries.`);
