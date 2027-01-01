import assert from 'node:assert/strict';
import { test } from 'node:test';
import { explain, find, hosted, normalize, suggest } from '../src/lookup.js';
import { load } from '../scripts/load.js';

const { entries } = load();
const ids = (list) => list.map((e) => e.id);

test('a path, a missing .exe and upper case all name the same process', () => {
  for (const name of ['SearchIndexer.exe', 'searchindexer', 'C:\\Windows\\System32\\SearchIndexer.exe', '"SearchIndexer.exe"', ' SEARCHINDEXER.EXE ']) {
    assert.deepEqual(ids(find(name, entries, 'windows')), ['windows/searchindexer'], name);
  }
  assert.equal(normalize('/usr/sbin/cupsd'), 'cupsd');
});

test('kernel threads are found by the part before the slash', () => {
  for (const name of ['kworker/0:1-events', '[kworker/u16:2]', 'kworker']) assert.deepEqual(ids(find(name, entries, 'linux')), ['linux/kworker'], name);
  for (const name of ['jbd2/sda1-8', 'jbd2/nvme0n1p2-', '[jbd2/dm-0-8]']) assert.deepEqual(ids(find(name, entries, 'linux')), ['linux/jbd2'], name);
  assert.equal(normalize('ksoftirqd/0'), 'ksoftirqd');
});

test('names that Linux cuts after 15 characters are found', () => {
  assert.deepEqual(ids(find('systemd-journal', entries, 'linux')), ['linux/systemd-journald']);
  assert.deepEqual(ids(find('systemd-timesyn', entries, 'linux')), ['linux/systemd-timesyncd']);
  assert.deepEqual(ids(find('unattended-upgr', entries, 'linux')), ['linux/unattended-upgrades']);
});

test('systemd does not match every program that starts with systemd', () => {
  assert.deepEqual(ids(find('systemd', entries, 'linux')), ['linux/systemd']);
});

test('services inside svchost.exe are found by service name, and svchost.exe gives its own entry', () => {
  assert.deepEqual(ids(find('SysMain', entries, 'windows')), ['windows/sysmain']);
  assert.deepEqual(ids(find('superfetch', entries, 'windows')), ['windows/sysmain']);
  assert.deepEqual(ids(find('svchost.exe', entries, 'windows')), ['windows/service-host']);
  assert.ok(ids(hosted('svchost.exe', entries)).includes('windows/bluetooth-support'));
  assert.deepEqual(hosted('spoolsv.exe', entries), []);
});

test('an empty or unknown name finds nothing, and a typo gets a suggestion', () => {
  assert.deepEqual(find('', entries), []);
  assert.deepEqual(find('no-such-program', entries), []);
  assert.deepEqual(ids(suggest('searchindxer', entries)), ['windows/searchindexer']);
  assert.deepEqual(suggest('zz', entries), []);
});

test('what is running is sorted into known and unknown', () => {
  const now = [
    { name: 'svchost.exe', services: ['BthAvctpSvc'] }, { name: 'svchost.exe', services: ['SysMain'] },
    { name: 'spoolsv.exe', services: ['Spooler'] }, { name: 'MyApp.exe', services: [] }, { name: 'MyApp.exe', services: [] },
  ];
  const { known, unknown } = explain(now, entries, 'windows');
  assert.deepEqual(ids(known).sort(), ['windows/print-spooler', 'windows/service-host', 'windows/sysmain']);
  assert.deepEqual(unknown, ['MyApp.exe', 'svchost.exe (BthAvctpSvc)']);
});

test('answers for another system are not mixed in', () => {
  assert.deepEqual(explain([{ name: 'cupsd' }], entries, 'windows').known, []);
});
