import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { pages } from '../scripts/pages.js';
import { renderElsewhere, renderEntry, renderUnread } from '../src/render.js';
import { elsewhere, folders, inPlace } from '../src/where.js';

const made = (id, process, folder) => ({
  id: `windows/${id}`, system: 'windows', name: id, process, folder, what: 'Does something useful.', stop: 'no', if_stopped: 'The useful thing stops.',
  sources: [{ url: 'https://learn.microsoft.com/en-us/windows/example', says: 'Microsoft says what it does.' }], checked: '2026-12-31',
});
const host = made('host', ['host.exe'], ['C:\\Windows\\System32', 'C:\\Windows\\SysWOW64']);
const phone = made('phone', ['PhoneExperienceHost.exe'], ['C:\\Program Files\\WindowsApps\\Microsoft.YourPhone_*']);

test('the file must sit directly in a folder that the entry names', () => {
  for (const path of ['C:\\Windows\\System32\\host.exe', 'C:\\WINDOWS\\SYSTEM32\\HOST.EXE', 'c:\\windows\\syswow64\\host.exe', '"C:\\Windows\\System32\\host.exe"', '\\\\?\\C:\\Windows\\System32\\host.exe', '\\??\\C:\\Windows\\System32\\host.exe', '\\SystemRoot\\System32\\host.exe', 'C:/Windows/System32/host.exe', 'C:\\Windows\\Temp\\..\\System32\\host.exe']) assert.equal(inPlace(path, host), true, path);
  for (const path of ['C:\\Windows\\System32\\evil\\host.exe', 'C:\\Windows\\host.exe', 'C:\\host.exe', 'C:\\Windows \\System32\\host.exe', 'C:\\Windows\\System32\\..\\Temp\\host.exe', 'C:\\Users\\sam\\C\\Windows\\System32\\host.exe', 'D:\\Windows\\System32\\host.exe', '\\\\server\\share\\host.exe']) assert.equal(inPlace(path, host), false, path);
});

test('when nobody can tell, it says so and raises no alarm', () => {
  for (const path of ['', null, undefined, 'host.exe', 'C:\\PROGRA~1\\App\\host.exe', '\\Device\\HarddiskVolume3\\Windows\\System32\\host.exe', 'C:\\Windows\\System32\\']) assert.equal(inPlace(path, host), null, String(path));
  assert.equal(inPlace('C:\\Temp\\host.exe', { ...host, folder: undefined }), null);
});

test('"*" stands for a part of one folder name, as in a store app with its version', () => {
  assert.equal(inPlace('C:\\Program Files\\WindowsApps\\Microsoft.YourPhone_1.24102.107.0_x64__8wekyb3d8bbwe\\PhoneExperienceHost.exe', phone), true);
  assert.equal(inPlace('C:\\Program Files\\WindowsApps\\Microsoft.YourPhone_1.0\\more\\PhoneExperienceHost.exe', phone), false);
  assert.equal(inPlace('C:\\Program Files\\WindowsApps\\Other.YourPhone_1.0\\PhoneExperienceHost.exe', phone), false);
  assert.equal(inPlace('C:\\Program Files (x86)\\App\\a.exe', made('a', ['a.exe'], ['C:\\Program Files (x86)\\App'])), true);
});

test('Windows can sit on another drive', () => {
  const env = { SystemRoot: 'D:\\WINNT', ProgramFiles: 'E:\\Programs (x86)', ProgramW6432: 'E:\\Programs', 'ProgramFiles(x86)': 'E:\\Programs (x86)', ProgramData: 'E:\\Data', PUBLIC: 'E:\\People\\Public' };
  assert.equal(inPlace('D:\\WINNT\\System32\\host.exe', host, env), true);
  assert.equal(inPlace('\\SystemRoot\\System32\\host.exe', host, env), true);
  assert.equal(inPlace('C:\\Windows\\System32\\host.exe', host, env), false);
  const all = made('all', ['x.exe'], ['C:\\Program Files\\A', 'C:\\Program Files (x86)\\A', 'C:\\ProgramData\\A', 'C:\\Users\\*\\AppData\\A', 'C:\\Other']);
  assert.deepEqual(folders(all, env), ['E:\\Programs\\A', 'E:\\Programs (x86)\\A', 'E:\\Data\\A', 'E:\\People\\*\\AppData\\A', 'C:\\Other']);
});

const running = [
  { name: 'host.exe', path: 'C:\\Windows\\System32\\host.exe' }, { name: 'HOST.EXE', path: 'C:\\Users\\sam\\Downloads\\host.exe' }, { name: 'HOST.EXE', path: 'c:\\users\\sam\\downloads\\HOST.EXE' },
  { name: 'host.exe', path: undefined }, { name: 'PhoneExperienceHost.exe', path: undefined }, { name: 'other.exe', path: 'C:\\Temp\\other.exe' }, { name: 'other.exe', path: undefined },
];

test('only programs with a folder in their entry are compared, each place once', () => {
  const linux = { ...host, id: 'linux/other', system: 'linux', process: ['other.exe'] };
  assert.deepEqual(elsewhere(running, [host, phone, linux, { ...made('other', ['other.exe']), folder: undefined }]), {
    found: [{ name: 'HOST.EXE', path: 'C:\\Users\\sam\\Downloads\\host.exe', folder: host.folder }], unread: ['host.exe', 'PhoneExperienceHost.exe'],
  });
});

test('the text about a program in another folder names both places, and stays silent without one', () => {
  const { found, unread } = elsewhere(running, [host, phone]);
  const text = renderElsewhere(found, false);
  assert.match(text, /HOST\.EXE\n +Yours runs from: +C:\\Users\\sam\\Downloads\\host\.exe\n +The real one is in: C:\\Windows\\System32 or C:\\Windows\\SysWOW64\n/);
  assert.match(text, /may be harmless/);
  assert.match(renderUnread(unread), /^Couldn't check the folder of 2 names, such as host\.exe\./);
  assert.match(renderUnread(['host.exe']), /^Couldn't check the folder of host\.exe\./);
  assert.equal(renderElsewhere([], false) + renderUnread([]), '');
});

test('an answer and its page say where the real one is', () => {
  const answer = renderEntry(phone, false);
  assert.match(answer, /Where the real one is: C:\\Program Files\\WindowsApps\\Microsoft\.YourPhone_\*\. The \* stands for a part that can differ.* If yours runs from another folder, it isn't the program/);
  assert.match(answer, /Open file location/);
  assert.doesNotMatch(renderEntry(host, false), /The \* stands for/);
  const page = new Map(pages([host, { ...phone, folder: undefined }], '<!-- list -->'));
  assert.match(page.get('windows/host/index.html'), /<h2>Is it the real one\?<\/h2>\s*<p><strong>Where the real one is:<\/strong> <code>C:\\Windows\\System32<\/code> or <code>C:\\Windows\\SysWOW64<\/code>\./);
  assert.doesNotMatch(page.get('windows/phone/index.html'), /real one/);
});

// Runs the real command on a pretend Windows: small scripts take the place of tasklist and PowerShell
test('--running on Windows names a program in another folder first, and works without PowerShell', { skip: process.platform === 'win32' }, (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'canistopit-where-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const root = fileURLToPath(new URL('..', import.meta.url));
  for (const part of ['bin', 'src', 'package.json']) cpSync(join(root, part), join(dir, part), { recursive: true });
  mkdirSync(join(dir, 'dist'));
  writeFileSync(join(dir, 'dist/entries.json'), JSON.stringify({ entries: [host, phone] }));
  const script = (name, text) => { writeFileSync(`${dir}/${name}`, `#!/bin/sh\ncat <<'END'\n${text}\nEND\n`); chmodSync(`${dir}/${name}`, 0o755); };
  script('tasklist', '"host.exe","4","N/A"\n"host.exe","5","N/A"\n"new.exe","6","N/A"');
  const powershell = '\\System32\\WindowsPowerShell\\v1.0\\powershell.exe';
  const SystemRoot = `${dir}/`;
  const run = (...args) => spawnSync(process.execPath, ['--import', 'data:text/javascript,Object.defineProperty(process,"platform",{value:"win32"})', join(dir, 'bin/canistopit.js'), '--running', ...args], { encoding: 'utf8', env: { PATH: `${dir}:${process.env.PATH}`, SystemRoot } });

  const without = run();
  assert.equal(without.status, 0, without.stderr);
  assert.match(without.stdout, /Leave it running\n +host +host\.exe\n\n1 more have no entry yet/);
  assert.doesNotMatch(without.stdout, /real one/);
  assert.equal(JSON.parse(run('--json').stdout).elsewhere, undefined);

  script(powershell, `"Name","ProcessId","ExecutablePath"\n"host.exe","4","${SystemRoot}\\System32\\host.exe"\n"host.exe","5","C:\\Temp\\host.exe"\n"new.exe","6",\n"PhoneExperienceHost.exe","7",`);
  const { stdout } = run();
  assert.match(stdout, /^\s*Not in the folder where the real one is\n +host\.exe\n +Yours runs from: +C:\\Temp\\host\.exe\n/);
  assert.ok(stdout.indexOf('Temp') < stdout.indexOf('Leave it running'));
  assert.match(stdout, /\nFor one of them: canistopit <name>\nCouldn't check the folder of 2 names, such as host\.exe\. [^\n]+\n$/); // the pretend Windows has no path that Windows would write
  assert.deepEqual(JSON.parse(run('--json').stdout).elsewhere, [{ name: 'host.exe', path: 'C:\\Temp\\host.exe', folder: [`${SystemRoot}\\System32`, `${SystemRoot}\\SysWOW64`] }]);
});
