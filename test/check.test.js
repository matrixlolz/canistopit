import assert from 'node:assert/strict';
import { test } from 'node:test';
import { check } from '../src/check.js';
import { load, loadRules } from '../scripts/load.js';

const rules = loadRules();
const good = {
  id: 'windows/example', system: 'windows', name: 'Example', process: ['example.exe'], service: 'Example', start: 'auto', what: 'Does something useful.',
  stop: 'depends', if_stopped: 'The useful thing stops.', sources: [{ url: 'https://learn.microsoft.com/en-us/windows/example', says: 'Microsoft says what it does.' }], checked: '2026-12-31',
};
const problems = (change, base = good) => check([{ ...base, ...change }], rules, '2027-01-01').join('\n');

test('every entry in the repository passes', () => {
  const { entries, errors } = load();
  assert.deepEqual([...errors, ...check(entries, rules, '9999-01-01')], []);
});

test('a correct entry passes', () => assert.equal(problems({}), ''));

test('protected processes can only say no', () => {
  const steps = { service: undefined, start: undefined, turn_off: ['Close it.'], turn_on: ['Open it.'] };
  for (const name of ['csrss.exe', 'CSRSS', 'MsMpEng.exe', 'lsass.exe']) assert.match(problems({ ...steps, process: [name] }), /protected list/, name);
  assert.match(problems({ service: 'wuauserv' }), /protected list/);
  assert.match(problems({ aliases: ['WinDefend'] }), /protected list/);
  assert.match(problems({ service: undefined, start: undefined, system: 'linux', units: ['dbus-daemon.service'] }), /protected list/);
});

test('a service inside svchost.exe can say depends, but svchost.exe itself cannot', () => {
  assert.equal(problems({ process: ['svchost.exe'] }), '');
  assert.match(problems({ process: ['svchost.exe'], service: undefined, start: undefined, turn_off: ['End it.'], turn_on: ['Restart.'] }), /protected list/);
});

test('an entry that lets you stop something says how to go back', () => {
  assert.match(problems({ service: undefined, start: undefined }), /one way/);
  assert.match(problems({ start: undefined }), /needs "start"/);
  assert.match(problems({ service: undefined, start: undefined, turn_off: ['Quit it.'] }), /go together/);
  assert.match(problems({ stop: 'no' }), /leave out start/);
  assert.match(problems({ if_stopped: undefined }), /"if_stopped" is missing/);
});

test('commands cannot be slipped in', () => {
  assert.match(problems({ service: 'x & del C:\\' }), /short service name/);
  assert.match(problems({ service: undefined, start: undefined, system: 'linux', units: ['a.service; rm -rf /'], sources: [{ url: 'https://ubuntu.com/x', says: 'It says what it does.' }] }), /not a unit name/);
  assert.match(problems({ try_first: 'Run `format C:` first.' }), /not in rules\/commands.yaml/);
  assert.match(problems({ note: 'Just use taskkill on it.' }), /looks like a command/);
  assert.match(problems({ note: 'Run sudo something.' }), /looks like a command/);
});

test('only official pages count as a source', () => {
  const source = (url) => problems({ sources: [{ url, says: 'The page says what it does.' }] });
  assert.match(source('https://www.file.net/process/x.html'), /not in rules\/sources.yaml/);
  assert.match(source('https://learn.microsoft.com/en-us/answers/questions/1/x'), /forum/);
  assert.match(source('http://learn.microsoft.com/x'), /https/);
  assert.match(source('https://learn.microsoft.com.evil.example/x'), /not in rules/);
  assert.match(source('https://notlearn.microsoft.com/x'), /not in rules/);
  assert.match(source('see the docs'), /not a link/);
  assert.match(problems({ sources: [] }), /every source/);
});

test('mistakes in the file get a plain message', () => {
  assert.match(problems({ stopp: 'no' }), /unknown field "stopp"/);
  assert.match(problems({ stop: 'maybe' }), /yes, depends or no/);
  assert.match(problems({ stop: true }), /must be text/);
  assert.match(problems({ checked: '2030-01-01' }), /"checked"/);
  assert.match(problems({ checked: '2026-13-45' }), /"checked"/);
  assert.match(check([good, { ...good, id: 'windows/again' }], rules, '2027-01-01').join(), /already in entries\/windows\/example/);
});

test("Apple's own code counts as official, and other GitHub pages don't", () => {
  const mac = (url) => problems({ system: 'macos', process: ['notifyd'], service: undefined, start: undefined, stop: 'no', sources: [{ url, says: 'It passes notifications between programs.' }] });
  assert.equal(mac('https://github.com/apple-oss-distributions/Libnotify/blob/main/notifyd/notifyd.8'), '');
  assert.match(mac('https://github.com/apple-oss-distributions-copy/Libnotify'), /not in rules\/sources\.yaml/);
  assert.match(mac('https://github.com/someone/notifyd'), /not in rules\/sources\.yaml/);
});
