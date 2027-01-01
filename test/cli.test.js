import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { newEntryUrl } from '../src/links.js';
import { clean, renderEntry } from '../src/render.js';
import { parseLinux, parseMac, parseTasklist } from '../src/running.js';
import { steps } from '../src/steps.js';
import { load } from '../scripts/load.js';

const { entries } = load();
const entry = (id) => entries.find((e) => e.id === id);
const cli = (...args) => spawnSync(process.execPath, [fileURLToPath(new URL('../bin/canistopit.js', import.meta.url)), ...args], { encoding: 'utf8' });

test('a Windows service gets the commands that Microsoft documents, and goes back to its own start type', () => {
  const s = steps(entry('windows/searchindexer'));
  assert.deepEqual(s.off.map((x) => x.run), ['sc.exe config WSearch start= disabled', 'net stop WSearch']);
  assert.deepEqual(s.on.map((x) => x.run), ['sc.exe config WSearch start= delayed-auto', 'net start WSearch']);
});

test('a Linux service is blocked, so that no other service can start it, and comes back with the same units', () => {
  const s = steps(entry('linux/cups'));
  assert.deepEqual(s.off.map((x) => x.run), ['sudo systemctl mask --now cups.service cups.socket cups.path']);
  assert.deepEqual(s.on.map((x) => x.run), ['sudo systemctl unmask cups.service cups.socket cups.path', 'sudo systemctl start cups.service cups.socket cups.path']);
});

test('an entry that says to leave it running never shows a way to stop it', () => {
  for (const e of entries.filter((x) => x.stop === 'no')) {
    assert.equal(steps(e), null, e.id);
    assert.doesNotMatch(renderEntry(e, false), /Turn it off/, e.id);
  }
});

test('process lists of all three systems are read', () => {
  assert.deepEqual(parseTasklist('"svchost.exe","1234","BITS,Winmgmt"\r\n"System","4","N/A"\r\n'), [{ name: 'svchost.exe', services: ['BITS', 'Winmgmt'] }, { name: 'System', services: [] }]);
  assert.deepEqual(parseLinux('    1 systemd-journal\n    2 kworker/0:1\n    0 kthreadd\n'), [{ name: 'systemd-journal', kernel: false }, { name: 'kworker/0:1', kernel: true }, { name: 'kthreadd', kernel: true }]);
  assert.deepEqual(parseMac('/sbin/launchd\n/Applications/Google Chrome.app/Contents/MacOS/Google Chrome\n'), [{ name: 'launchd' }, { name: 'Google Chrome' }]);
});

test('a process name cannot send control codes to the terminal', () => assert.equal(clean('bad\x1b[2Jname\n'), 'bad[2Jname'));

test('the link to add an entry never carries a path', () => {
  const url = decodeURIComponent(newEntryUrl('C:\\Users\\sam\\secret project\\tool.exe'));
  assert.doesNotMatch(url, /sam|secret/);
  assert.match(url, /tool\.exe/);
});

test('the command answers, and uses its exit codes', () => {
  const found = cli('SearchIndexer.exe', '--system', 'windows');
  assert.equal(found.status, 0);
  assert.match(found.stdout, /You can stop it if you don't use it/);
  assert.equal(cli('no-such-program').status, 1);
  assert.equal(cli().status, 2);
  assert.equal(cli('--nope').status, 2);
  assert.equal(cli('--system', 'beos', 'x').status, 2);
  assert.equal(JSON.parse(cli('--json', 'cupsd').stdout)[0].id, 'linux/cups');
  assert.equal(JSON.parse(cli('--list', '--json').stdout).length, entries.length);
});

test('protected process lookups only report leave-running answers', () => {
  for (const [name, system, id] of [
    ['lsass.exe', 'windows', 'windows/lsass'],
    ['svchost.exe', 'windows', 'windows/service-host'],
    ['systemd-journal', 'linux', 'linux/systemd-journald']
  ]) {
    const result = cli('--json', '--system', system, name);
    assert.equal(result.status, 0, result.stderr);
    const answers = JSON.parse(result.stdout);
    assert.deepEqual(answers.map(({ id, stop }) => ({ id, stop })), [{ id, stop: 'no' }]);
  }
  const hosted = cli('--json', '--system', 'windows', 'SysMain');
  assert.equal(hosted.status, 0);
  assert.deepEqual(JSON.parse(hosted.stdout).map(({ id }) => id), ['windows/sysmain']);
});

test('it reads what is running on this computer', { skip: !['linux', 'darwin', 'win32'].includes(process.platform) }, () => {
  const { known, unknown } = JSON.parse(cli('--running', '--json').stdout);
  assert.ok(known.length + unknown.length > 0);
  assert.equal(cli('--missing').status, 0);
});
