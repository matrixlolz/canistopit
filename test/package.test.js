import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { load } from '../scripts/load.js';

const root = fileURLToPath(new URL('..', import.meta.url));

test('the packed package works in another project, from code and as a command', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'canistopit-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const run = (command, cwd) => execSync(command, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

  // Packs a copy without its scripts, because "npm pack" would build dist/ again while other tests read it
  const copy = join(dir, 'copy');
  cpSync(root, copy, { recursive: true, filter: (from) => !/[\\/](node_modules|\.git)([\\/]|$)/.test(from.slice(root.length - 1)) });
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  delete pkg.scripts;
  writeFileSync(join(copy, 'package.json'), JSON.stringify(pkg));
  const [{ filename, files }] = JSON.parse(run('npm pack --json', copy));
  const app = join(dir, 'app');
  mkdirSync(app);
  assert.ok(!files.some((f) => /^(entries|site|scripts|test)\//.test(f.path)), 'only what the package needs');
  writeFileSync(join(app, 'package.json'), '{"type":"module"}');
  run(`npm install --offline --no-audit --no-fund ../copy/${filename}`, app);

  writeFileSync(join(app, 'use.js'), `
    import { entries, lookup, steps } from 'canistopit';
    import { readFileSync } from 'node:fs';
    import { createRequire } from 'node:module';
    const data = JSON.parse(readFileSync(createRequire(import.meta.url).resolve('canistopit/entries.json'), 'utf8'));
    const [spooler] = lookup('spoolsv.exe', { system: 'windows' });
    let wrong;
    try { lookup('x', { system: 'beos' }); } catch (e) { wrong = e.name; }
    console.log(JSON.stringify({
      count: entries.length, data: data.entries.length, id: spooler.id, off: steps(spooler).off.length,
      leave: steps(entries.find((e) => e.stop === 'no')), none: lookup('no-such-program'),
      other: lookup('spoolsv.exe', { system: 'linux' }), wrong,
    }));
  `);
  const count = load().entries.length;
  assert.deepEqual(JSON.parse(run('node use.js', app)), { count, data: count, id: 'windows/print-spooler', off: 2, leave: null, none: [], other: [], wrong: 'TypeError' });
  assert.match(run('npx --no-install canistopit --version', app), /^\d+\.\d+\.\d+/);
});

test('the types name every field that entries use', () => {
  const types = readFileSync(join(root, 'src/index.d.ts'), 'utf8');
  for (const field of new Set(load().entries.flatMap(Object.keys))) assert.match(types, new RegExp(`\\b${field}\\??:`), field);
});
