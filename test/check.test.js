import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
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

test('protected lookup keys also include display names, hosted aliases and Linux prefixes', () => {
  assert.match(problems({ name: 'lsass.exe' }), /protected list/);
  assert.match(problems({ process: ['svchost.exe'], aliases: ['svchost'] }), /protected list/);
  assert.match(problems({ process: ['svchost.exe'], name: 'Service Host', aliases: ['svchost.exe'] }), /protected list/);
  assert.match(problems({
    system: 'linux', name: 'Synthetic prefix', process: ['systemd-journal-fixture'], service: undefined, start: undefined,
    turn_off: ['Close the fixture.'], turn_on: ['Reopen the fixture.'], sources: [{ url: 'https://ubuntu.com/', says: 'Synthetic validation test only.' }],
  }), /protected list/);
  // A genuine hosted service's distinct process/service and display name still work.
  assert.equal(problems({ process: ['svchost.exe'] }), '');
});

test('two entries cannot answer the same display name or Linux truncated name', () => {
  const second = { ...good, id: 'windows/second', process: ['second.exe'], service: 'Second', name: good.name };
  assert.match(check([good, second], rules, '2027-01-01').join('\n'), /already in entries/);
  const linux = { ...good, system: 'linux', id: 'linux/first', name: 'First fixture', process: ['syntheticprefix-one'], service: undefined, start: undefined,
    turn_off: ['Close the fixture.'], turn_on: ['Reopen the fixture.'], sources: [{ url: 'https://ubuntu.com/', says: 'Synthetic validation test only.' }] };
  const other = { ...linux, id: 'linux/second', name: 'Second fixture', process: ['syntheticprefix-two'] };
  assert.match(check([linux, other], rules, '2027-01-01').join('\n'), /already in entries/);
});

test('the checker subprocess refuses entries that could give protected lookups a stoppable answer', (t) => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const folder = mkdtempSync(join(tmpdir(), 'canistopit-protected-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const fixture = join(folder, 'repo');
  for (const part of ['entries', 'rules', 'src', 'scripts/check.js', 'scripts/load.js', 'package.json', 'node_modules/yaml']) {
    cpSync(join(root, part), join(fixture, part), { recursive: true });
  }
  const scripts = [join(fixture, 'scripts/check.js')];
  // macOS temp directories can be aliases (e.g. /var -> /private/var). Deliberately
  // invoke the checker through such a path on POSIX rather than relying on the host layout.
  if (process.platform !== 'win32') {
    const alias = join(folder, 'linked');
    symlinkSync(fixture, alias, 'dir');
    scripts.push(join(alias, 'scripts/check.js'));
  }
  for (const script of scripts) {
    const result = spawnSync(process.execPath, [script], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /\d+ entries OK\./, script);
  }
  const base = { ...good, name: 'Synthetic fixture', process: ['synthetic-probe.exe'], what: 'Synthetic validation fixture only.',
    if_stopped: 'No actual process is changed.', sources: [{ url: 'https://learn.microsoft.com/en-us/windows/', says: 'Synthetic validation test only.' }] };
  const { id, system, ...entry } = base;
  const cases = [
    ['windows/synthetic-protected-name', { ...entry, name: 'lsass.exe', service: undefined, start: undefined, turn_off: ['Close the fixture.'], turn_on: ['Reopen the fixture.'] }],
    ['windows/synthetic-host-alias', { ...entry, process: ['svchost.exe'], service: 'SyntheticProbe', aliases: ['svchost'] }],
    ['linux/synthetic-prefix', { ...entry, process: ['systemd-journal-fixture'], service: undefined, start: undefined, turn_off: ['Close the fixture.'], turn_on: ['Reopen the fixture.'], sources: [{ url: 'https://ubuntu.com/', says: 'Synthetic validation test only.' }] }],
  ];
  for (const [name, value] of cases) writeFileSync(join(fixture, 'entries', `${name}.yaml`), JSON.stringify(value));
  for (const script of scripts) {
    const result = spawnSync(process.execPath, [script], { encoding: 'utf8' });
    assert.equal(result.status, 1, script);
    for (const [name] of cases) assert.ok(result.stderr.split('\n').some((line) => line.startsWith(`entries/${name}.yaml:`) && line.includes('protected list')), result.stderr);
  }
  // Importing loadChecked() is not execution, including when there is no script
  // in argv[1] or the first argument of an inline program is not a real file.
  for (const args of [[], [join(folder, 'not-a-file')]]) {
    const result = spawnSync(process.execPath, ['--input-type=module', '--eval', `import ${JSON.stringify(pathToFileURL(scripts[0]).href)};`, ...args], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, '');
    assert.equal(result.stderr, '');
  }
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

test('a service names its program, and not itself, in "process"', () => {
  assert.match(problems({ process: ['Example'] }), /"process" must be the program that runs the service/);
  assert.equal(problems({ process: ['com.example.service'] }), '');
  assert.equal(problems({ process: ['Example'], service: undefined, start: undefined, stop: 'no' }), '');
});

test('the folder of the real one is a whole path on Windows', () => {
  for (const folder of [['C:\\Windows\\System32', 'C:\\Windows\\SysWOW64'], ['C:\\Program Files (x86)\\Some App'], ['C:\\Program Files\\WindowsApps\\Microsoft.YourPhone_*'], ['C:\\Users\\*\\AppData\\Local\\App']]) assert.equal(problems({ folder }), '', folder[0]);
  for (const folder of ['D:\\App', 'c:\\App', 'C:\\App\\', 'C:\\', 'C:/App', 'App', '%ProgramFiles%\\App', 'C:\\App\\..\\Other', '"C:\\App"', "C:\\It's", 'C:\\\\App', `C:\\${'a'.repeat(160)}`]) assert.match(problems({ folder: [folder] }), /"folder" must be a whole path/, folder);
  for (const folder of ['C:\\Users\\sam\\AppData', 'C:\\Users\\sam']) assert.match(problems({ folder: [folder] }), /anyone's own name/, folder);
  assert.match(problems({ folder: 'C:\\Windows' }), /must be a list/);
  assert.match(problems({ process: ['svchost.exe'], folder: ['C:\\Windows\\System32'] }), /svchost\.exe has its own entry/);
  assert.match(problems({ system: 'linux', service: undefined, start: undefined, stop: 'no', folder: ['C:\\Windows'] }), /"folder" is for Windows/);
});

test('a colon without quotes gets a hint', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'canistopit-colon-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, 'linux'));
  writeFileSync(join(dir, 'linux/a.yaml'), 'what: Chat: calls and games\n');
  assert.match(load(dir).errors[0], /^entries\/linux\/a\.yaml: Put quotes around text that has a colon in it\./);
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
