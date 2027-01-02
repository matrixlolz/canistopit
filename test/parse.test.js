import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decode, parseList, parsePaths, parseTasklist } from '../src/parse.js';

const lines = (...all) => all.join('\r\n');
const names = (text, system) => parseList(text, system).map((p) => p.name);
const services = (text) => Object.fromEntries(parseList(text, 'windows').map((p) => [p.name, p.services]));

test('tasklist /svc /fo csv is read with and without its heading, and with the prompt around it', () => {
  const rows = ['"System Idle Process","0","N/A"', '"svchost.exe","1012","DcomLaunch,PlugPlay,Power"', '"explorer.exe","7120","N/A"'];
  const expected = [{ name: 'System Idle Process', services: [] }, { name: 'svchost.exe', services: ['DcomLaunch', 'PlugPlay', 'Power'] }, { name: 'explorer.exe', services: [] }];
  assert.deepEqual(parseList(lines(...rows), 'windows'), expected);
  assert.deepEqual(parseList(lines('"Image Name","PID","Services"', ...rows, ''), 'windows'), expected);
  assert.deepEqual(parseList(lines('Microsoft Windows [Version 10.0.26100.2605]', '', 'C:\\Users\\sam>tasklist /svc /fo csv', '', '"Image Name","PID","Services"', ...rows, '', 'C:\\Users\\sam>'), 'windows'), expected);
});

test('Windows in another language translates the headings and "N/A"', () => {
  const german = lines('"Abbildname","PID","Dienste"', '"System Idle Process","0","Nicht zutreffend"', '"svchost.exe","1012","Spooler"', '"explorer.exe","7120","Nicht zutreffend"');
  assert.deepEqual(services(german), { 'System Idle Process': [], 'svchost.exe': ['Spooler'], 'explorer.exe': [] });
});

test('a list without services does not take memory use for a service', () => {
  assert.deepEqual(parseTasklist('"svchost.exe","1012","Services","0","31,204 K"\r\n"explorer.exe","7120","Console","1","182,300 K"\r\n'), [{ name: 'svchost.exe', services: [] }, { name: 'explorer.exe', services: [] }]);
});

test('a service that Windows starts for each person loses the number at its end', () => {
  assert.deepEqual(services('"svchost.exe","9120","cbdhsvc_4a3b2"\r\n"my_cafe.exe","1","my_cafe"'), { 'svchost.exe': ['cbdhsvc'], 'my_cafe.exe': ['my_cafe'] });
});

test('the tables of tasklist are read, with names that they cut and services that they wrap', () => {
  assert.deepEqual(names(lines(
    'PS C:\\Users\\sam> tasklist', '',
    'Image Name                     PID Session Name        Session#    Mem Usage',
    '========================= ======== ================ =========== ============',
    'System Idle Process              0 Services                   0          8 K',
    'StartMenuExperienceHost.e     7788 Console                    1     66,148 K',
    'SecurityHealthSystray.exe     9004 Console                    1      9,148 K', '',
    'PS C:\\Users\\sam> ',
  ), 'windows'), ['System Idle Process', 'StartMenuExperienceHost.exe', 'SecurityHealthSystray.exe']);
  assert.deepEqual(services(lines(
    'Image Name                     PID Services                                    ',
    '========================= ======== ============================================',
    'System Idle Process              0 N/A                                         ',
    'svchost.exe                    920 BrokerInfrastructure, DcomLaunch, PlugPlay, ',
    '                                   Power, SystemEventsBroker                   ',
    'explorer.exe                  4000 N/A                                         ',
  )), { 'System Idle Process': [], 'svchost.exe': ['BrokerInfrastructure', 'DcomLaunch', 'PlugPlay', 'Power', 'SystemEventsBroker'], 'explorer.exe': [] });
  const squeezed = 'Image Name PID Services\n===== === ========\nSystem Idle Process 0 N/A\nsvchost.exe 920 DcomLaunch, PlugPlay';
  assert.deepEqual(names(squeezed, 'windows'), ['System Idle Process', 'svchost.exe']);
});

test('one name or path on each line works for all systems', () => {
  assert.deepEqual(names('svchost.exe\nC:\\Program Files\\Some App\\Some App.exe\n\n  System  \n', 'windows'), ['svchost.exe', 'Some App.exe', 'System']);
  assert.deepEqual(names('/sbin/launchd\n/Applications/Google Chrome.app/Contents/MacOS/Google Chrome\n-zsh\n', 'macos'), ['launchd', 'Google Chrome', 'zsh']);
  assert.deepEqual(parseList('COMMAND\nsystemd\nkworker/0:1-events\nkworker/R-rcu_gp\ncupsd\n', 'linux'), [{ name: 'systemd', kernel: false }, { name: 'kworker/0:1-events', kernel: true }, { name: 'kworker/R-rcu_gp', kernel: true }, { name: 'cupsd', kernel: false }]);
});

test('what a terminal shows around the list is left out', () => {
  assert.deepEqual(names('Last login: Sat Jan  2 14:00:00 on ttys000\nsam@Mac ~ % ps -axwwo comm=\n/sbin/launchd\n/usr/sbin/notifyd\nsam@Mac ~ % ', 'macos'), ['launchd', 'notifyd']);
  assert.deepEqual(parseList('sam@pc:~$ ps -eo ppid=,comm=\n      0 systemd\n      2 rcu_preempt\n   1200 cupsd\nsam@pc:~$ ', 'linux'), [{ name: 'systemd', kernel: false }, { name: 'rcu_preempt', kernel: true }, { name: 'cupsd', kernel: false }]);
  assert.deepEqual(names('➜  ~ ps -eo comm=\nsystemd\ncupsd\n➜  ~ ', 'linux'), ['systemd', 'cupsd']);
});

test('ps aux, ps -ef and ps -e give the program without its options', () => {
  assert.deepEqual(parseList([
    'USER         PID %CPU %MEM    VSZ   RSS TTY      STAT START   TIME COMMAND',
    'root           1  0.0  0.1 168000 11000 ?        Ss   10:00   0:02 /sbin/init splash',
    'root          15  0.0  0.0      0     0 ?        I<   10:00   0:00 [kworker/0:0H-events_highpri]',
    'root         900  0.0  0.1  30000  9000 ?        Ss   Jan01   0:00 /usr/sbin/cupsd -l',
    'root         901  0.0  0.1  30000  9000 ?        Ssl  10:00   0:00 /usr/bin/python3 /usr/bin/networkd-dispatcher --run-startup-triggers',
    'sam         1901  0.0  0.0      0     0 ?        Z    10:00   0:00 [sh] <defunct>',
    'root        1903  0.0  0.1  30000  9000 ?        Ss   10:00   0:00 sshd: sam@pts/0',
    'sam         1904  0.0  0.1  30000  9000 pts/0    Ss   10:00   0:00 -bash',
  ].join('\n'), 'linux'), [{ name: 'init' }, { name: 'kworker/0:0H-events_highpri', kernel: true }, { name: 'cupsd' }, { name: 'networkd-dispatcher' }, { name: 'sh', kernel: true }, { name: 'sshd' }, { name: 'bash' }]);
  assert.deepEqual(names('UID          PID    PPID  C STIME TTY          TIME CMD\nroot         900       1  0 Jan01 ?        1-00:00:00 /usr/sbin/cupsd -l', 'linux'), ['cupsd']);
  assert.deepEqual(names('    PID TTY          TIME CMD\n      1 ?        00:00:02 systemd\n    900 ?        00:00:00 cupsd', 'linux'), ['systemd', 'cupsd']);
  assert.deepEqual(names([
    'USER               PID  %CPU %MEM      VSZ    RSS   TT  STAT STARTED      TIME COMMAND',
    'sam                900   0.0  0.1 411000000 150000   ??  S     9:10AM   0:10.10 /Applications/Google Chrome.app/Contents/MacOS/Google Chrome --type=renderer',
    'root                50   0.0  0.1 411000000 150000   ??  Ss   Mon09AM   0:10.10 /usr/libexec/trustd --agent',
  ].join('\n'), 'macos'), ['Google Chrome', 'trustd']);
});

test('a text without names gives nothing, and a file that is no text neither', () => {
  for (const system of ['windows', 'macos', 'linux']) {
    assert.deepEqual(parseList(' \n\n', system), []);
    assert.deepEqual(parseList('MZ\0\0binary', system), []);
  }
});

test('files that PowerShell writes are read by the mark at their start', () => {
  const text = '"svchost.exe","1012","Spooler"';
  const wide = Buffer.from(`\uFEFF${text}`, 'utf16le');
  assert.equal(decode(wide), text);
  assert.equal(decode(Buffer.from(wide).swap16()), text);
  assert.equal(decode(Buffer.from(`\uFEFF${text}`)), text);
  assert.equal(decode(Buffer.from(text)), text);
  assert.equal(decode(Buffer.from('')), '');
});

test('the paths that PowerShell prints are read, and the ones that Windows keeps to itself are empty', () => {
  const csv = '"Name","ProcessId","ExecutablePath"\r\n"csrss.exe","700",\r\n"Some App.exe","7120","D:\\Apps, old\\Some App.exe"\r\n';
  assert.deepEqual(parsePaths(csv), [{ name: 'csrss.exe', path: undefined }, { name: 'Some App.exe', path: 'D:\\Apps, old\\Some App.exe' }]);
});
