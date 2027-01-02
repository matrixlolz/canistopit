import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { entries } from '../dist/entries.js';
import { explain, find } from '../src/lookup.js';
import { parseList } from '../src/parse.js';
import { renderEntry } from '../src/render.js';
import { steps } from '../src/steps.js';

test('LanmanServer is leave-running across generic Windows lookups and pasted lists', () => {
  const known = explain(parseList('"svchost.exe","1212","LanmanServer"', 'windows'), entries, 'windows').known;
  const entry = find('LanmanServer', entries, 'windows')[0];
  assert.equal(entry.id, 'windows/server');
  assert.equal(entry.stop, 'no');
  assert.equal(known.find(e => e.id === entry.id)?.stop, 'no');
  assert.ok(known.every(e => e.stop === 'no'));
  assert.equal(steps(entry), null);
  assert.doesNotMatch(renderEntry(entry, false), /Turn it off|net stop LanmanServer|start= disabled/);
  const page = readFileSync(new URL('../dist/site/windows/server/index.html', import.meta.url), 'utf8');
  assert.match(page, /Leave it running/);
  assert.doesNotMatch(page, /Turn it off|net stop LanmanServer|start= disabled/);
});

test('every stoppable Windows service checks stop success before changing startup and rejects dependent stop prompts', () => {
  for (const e of entries.filter(e => e.system === 'windows' && e.service && e.stop !== 'no')) {
    const s = steps(e);
    assert.match(s.before.why, /DISABLED, unreadable, or not AUTO_START, AUTO_START \(DELAYED\), or DEMAND_START, stop here/);
    assert.equal(s.off[0].run, `net stop ${e.service}`);
    assert.match(s.off[0].why, /dependent services, choose N and stop here/);
    assert.equal(s.off[1].run, `sc.exe config ${e.service} start= disabled`);
    assert.match(s.off[1].why, /Only if the previous step succeeded without stopping dependent services/);
    assert.doesNotMatch(JSON.stringify(s), /press Y|come back when you restart/);
    assert.match(renderEntry(e, false), /choose N and stop here/);
  }
});
