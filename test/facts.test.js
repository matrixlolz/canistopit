import assert from 'node:assert/strict';
import { test } from 'node:test';
import { alarms, annotations, compareFolders, compareServices, isHome, places, readService, search } from '../scripts/try-facts.js';
import { elsewhere } from '../src/where.js';

const entry = (id, process, more) => ({ id: `windows/${id}`, system: 'windows', process, ...more });
const qc = (start, path) => `[SC] QueryServiceConfig SUCCESS\r\n\r\nSERVICE_NAME: Example\r\n        TYPE               : 10  WIN32_OWN_PROCESS \r\n        START_TYPE         : ${start}\r\n        ERROR_CONTROL      : 1   NORMAL\r\n        BINARY_PATH_NAME   : ${path}\r\n        DISPLAY_NAME       : Example\r\n`;

test('the search goes through every folder except the ones with spare copies', () => {
  const disk = {
    'C:\\Windows': ['System32\\', 'WinSxS\\', 'explorer.exe'], 'C:\\Windows\\System32': ['Svchost.exe', 'evil\\'], 'C:\\Windows\\System32\\evil': ['svchost.exe', 'notes.txt'], 'C:\\Windows\\WinSxS': ['svchost.exe'],
  };
  const read = (at) => disk[at].map((name) => ({ name: name.replace('\\', ''), folder: name.endsWith('\\') }));
  assert.deepEqual(search('C:\\Windows', new Set(['svchost.exe']), read).sort(), ['C:\\Windows\\System32\\Svchost.exe', 'C:\\Windows\\System32\\evil\\svchost.exe']);
});

test('a file that the machine has only in another folder is a mistake in the entry', () => {
  const entries = [
    entry('right', ['right.exe', 'absent.exe'], { folder: ['C:\\Windows\\System32'] }), entry('wrong', ['wrong.exe'], { folder: ['C:\\Windows\\System32'] }),
    entry('app', ['app.exe'], { folder: ['C:\\Program Files\\App_*'] }), entry('silent', ['silent.exe']),
  ];
  const files = ['C:\\WINDOWS\\system32\\Right.exe', 'C:\\Windows\\SysWOW64\\right.exe', 'C:\\Windows\\wrong.exe', 'C:\\Program Files\\App_1.2\\app.exe', 'C:\\silent.exe'];
  assert.deepEqual(compareFolders(entries, files, {}), {
    lines: ['right.exe: C:\\WINDOWS\\system32\\Right.exe (also C:\\Windows\\SysWOW64\\right.exe)', 'app.exe: C:\\Program Files\\App_1.2\\app.exe'],
    wrong: ["entries/windows/wrong.yaml: wrong.exe isn't in C:\\Windows\\System32. This machine has it in C:\\Windows\\wrong.exe"],
  });
  const { found } = elsewhere([{ name: 'right.exe', path: 'C:\\Windows\\right.exe' }], entries);
  assert.deepEqual(alarms(found), ['right.exe runs from C:\\Windows\\right.exe, and its entry says C:\\Windows\\System32']);
});

test('what Windows says about a service is read, with quotes, spaces and options', () => {
  assert.deepEqual(readService(qc('2   AUTO_START  (DELAYED)', 'C:\\Windows\\system32\\svchost.exe -k netsvcs -p')), { program: 'svchost.exe', start: 'AUTO_START (DELAYED)' });
  assert.deepEqual(readService(qc('3   DEMAND_START', '"C:\\Program Files (x86)\\Some App\\Update.exe" /svc')), { program: 'Update.exe', start: 'DEMAND_START' });
  assert.equal(readService(qc('3   DEMAND_START', 'C:\\Program Files\\Some App\\App.exe -x')).program, 'App.exe');
  assert.equal(readService(qc('3   DEMAND_START', '"C:\\Program Files\\Some App\\com.app.service"')).program, 'com.app.service');
  assert.equal(readService(qc('1   SYSTEM_START', '\\SystemRoot\\System32\\drivers\\x.sys')).program, 'x.sys');
});

test('a service with another program or another start is a mistake in the entry', () => {
  const now = {
    Same: { program: 'SVCHOST.EXE', start: 'AUTO_START (DELAYED)' }, Program: { program: 'lsass.exe', start: 'DEMAND_START' }, Start: { program: 'svchost.exe', start: 'DEMAND_START' },
    Off: { program: 'svchost.exe', start: 'DISABLED' }, Answer: { program: 'svchost.exe', start: 'AUTO_START' }, Closed: '[SC] OpenService FAILED 5: Access is denied.',
  };
  const service = (name, more) => entry(name.toLowerCase(), ['svchost.exe'], { service: name, ...more });
  const { lines, wrong, missing } = compareServices([
    service('Same', { start: 'delayed-auto' }), service('Program'), service('Start', { start: 'auto' }), service('Off', { start: 'auto' }), service('Answer'), service('Gone', { start: 'auto' }), service('Closed'), entry('app', ['app.exe']),
  ], (name) => now[name] ?? null);
  assert.equal(lines.length, 5);
  assert.deepEqual(wrong, ['entries/windows/program.yaml: lsass.exe runs Program on this machine, and "process" says svchost.exe', 'entries/windows/start.yaml: Start is DEMAND_START on this machine, and "start" says auto']);
  assert.deepEqual(missing, ['Gone', 'Closed ([SC] OpenService FAILED 5: Access is denied.)']);
});

test('only Windows 11 counts as the Windows that people have at home', () => {
  assert.equal(isHome('Windows 11 Enterprise', '10.0.26100'), true);
  assert.equal(isHome('Windows Server 2025 Datacenter', '10.0.26100'), false);
  assert.equal(isHome('Windows 10 Pro', '10.0.19045'), false);
});

test('an entry without a folder gets the places where its programs are', () => {
  const files = [
    'C:\\Windows\\System32\\Tool.exe', 'C:\\Windows\\SysWOW64\\tool.exe', 'C:\\Windows\\System32\\DriverStore\\FileRepository\\tool.inf_amd64_1\\tool.exe', 'C:\\Program Files\\Guard\\guard.exe',
    'C:\\ProgramData\\Guard\\Platform\\4.18.24090.11-0\\guard.exe', 'C:\\Program Files\\WindowsApps\\Some.App_1.2.3.0_arm64__8wekyb3d8bbwe\\store.exe', 'C:\\Windows\\System32\\svchost.exe', 'C:\\Windows\\named.exe',
  ];
  assert.deepEqual(places([
    entry('tool', ['tool.exe', 'absent.exe']), entry('guard', ['guard.exe']), entry('store', ['store.exe']), entry('hosted', ['svchost.exe'], { service: 'Hosted' }), entry('named', ['named.exe'], { folder: ['C:\\Windows'] }),
  ], files), [
    'windows/tool: [C:\\Windows\\System32, C:\\Windows\\SysWOW64], without absent.exe', 'windows/guard: [C:\\Program Files\\Guard, C:\\ProgramData\\Guard\\Platform\\*]',
  ]);
});

test('messages for GitHub hold several lines, and a long list goes in a few parts', () => {
  assert.deepEqual(annotations('error', 'Wrong', ['a: 100%', 'b'], 3), ['::error title=Wrong::a: 100%25%0Ab']);
  assert.deepEqual(annotations('error', 'Wrong', [], 3), []);
  const long = annotations('notice', 'Places', Array.from({ length: 300 }, () => 'x'.repeat(99)), 3);
  assert.equal(long.length, 3);
  assert.match(long[2], /^::notice title=Places \(3 of 8\)::x/);
  for (const line of long) assert.ok(line.split('::')[2].replaceAll('%0A', '\n').length <= 4096);
});
