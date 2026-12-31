#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { explain, find, hosted, suggest } from '../src/lookup.js';
import { REPO } from '../src/links.js';
import { clean, renderEntry, renderList, renderMissing } from '../src/render.js';
import { SYSTEM_OF, running } from '../src/running.js';
import { SYSTEM } from '../src/words.js';

const HELP = `canistopit: can I stop this process?

  canistopit SearchIndexer.exe   look up a process or a service
  canistopit --running           explain what is running on this computer
  canistopit --missing           list what is running and has no entry yet
  canistopit --list              list every entry
  --system windows|macos|linux   answer for another system
  --json                         print the answer as JSON

It only gives advice. It never stops or changes anything, and sends nothing.
Exit codes: 0 found, 1 no entry yet, 2 wrong usage.`;

function fail(message) {
  console.error(message);
  process.exit(2);
}

const args = process.argv.slice(2);
const take = (flag) => { const i = args.indexOf(flag); return i === -1 ? false : Boolean(args.splice(i, 1)); };
const json = take('--json');
let system = SYSTEM_OF[process.platform];
const at = args.indexOf('--system');
if (at !== -1) {
  [, system] = args.splice(at, 2);
  if (!SYSTEM[system]) fail('Usage: --system windows|macos|linux');
}
if (take('--help') || take('-h')) { console.log(HELP); process.exit(); }
if (take('--version')) {
  console.log(JSON.parse(readFileSync(new URL('../package.json', import.meta.url))).version);
  process.exit();
}

let entries;
try {
  ({ entries } = JSON.parse(readFileSync(new URL('../dist/entries.json', import.meta.url))));
} catch {
  fail('dist/entries.json is missing. If this is a git checkout, run: npm install && npm run build');
}

const color = Boolean(process.stdout.isTTY) && !process.env.NO_COLOR;
const print = (value, text) => console.log(json ? JSON.stringify(value, null, 2) : text);
const mode = ['--running', '--missing', '--list'].find(take);
const unknownFlag = args.find((a) => a.startsWith('-'));
if (unknownFlag) fail(`Unknown option ${unknownFlag}. Try: canistopit --help`);

if (mode === '--list') {
  const list = at === -1 ? entries : entries.filter((e) => e.system === system);
  print(list, renderList(list, color));
} else if (mode) {
  if (system !== SYSTEM_OF[process.platform]) fail(`${mode} works for the computer it runs on.`);
  let now;
  try { now = running(); } catch (e) { fail(`Couldn't read the list of running programs: ${e.message}`); }
  // Kernel threads have no program to look up, so they never count as missing
  const { known, unknown } = explain(now.filter((p) => !p.kernel || find(p.name, entries, system).length), entries, system);
  if (mode === '--missing') {
    print(unknown, unknown.length
      ? [...unknown.map(clean), '', `${unknown.length} without an entry. Leave out private names if you share this list.`, `Pick one and add it: ${REPO}/blob/main/CONTRIBUTING.md`].join('\n')
      : 'Everything that is running has an entry.');
  } else {
    print({ known, unknown }, [known.length ? renderList(known, color) : 'Nothing that is running has an entry yet.', '', unknown.length ? `${unknown.length} more have no entry yet. To see them: canistopit --missing` : '', known.length ? 'For one of them: canistopit <name>' : ''].filter((l, i) => i < 2 || l).join('\n'));
  }
} else {
  if (!args.length) { console.log(HELP); process.exit(2); }
  const query = args.join(' ');
  const found = find(query, entries, system);
  // An answer for this computer's system is enough. Others are shown only when it has none, or when asked for JSON.
  const here = found.filter((e) => e.system === system);
  const shown = json || !here.length ? found : here;
  if (json) console.log(JSON.stringify(shown, null, 2));
  else if (!shown.length) console.log(renderMissing(query, suggest(query, entries)));
  else {
    console.log(shown.map((e) => renderEntry(e, color)).join('\n'));
    const inside = hosted(query, entries);
    if (inside.length) console.log(`\nServices inside it that have an entry:\n${inside.map((e) => `  ${e.service.padEnd(14)} ${e.name}`).join('\n')}`);
  }
  process.exitCode = shown.length ? 0 : 1;
}
