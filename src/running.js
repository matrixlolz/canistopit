// Reads the names of running programs. It never stops or changes one.
import { execFileSync } from 'node:child_process';

export const SYSTEM_OF = { win32: 'windows', darwin: 'macos', linux: 'linux' };

/** `tasklist /svc /fo csv /nh` prints "svchost.exe","1234","BITS,Winmgmt" */
export function parseTasklist(text) {
  return text.split(/\r?\n/).filter(Boolean).map((line) => {
    const [name, , services = ''] = [...line.matchAll(/"([^"]*)"/g)].map((m) => m[1]);
    return { name, services: services.split(',').map((s) => s.trim()).filter((s) => s && s !== 'N/A') };
  }).filter((p) => p.name);
}

/** `ps -eo ppid=,comm=`. Children of process 2 are threads of the Linux kernel, so only those with an entry matter. */
export function parseLinux(text) {
  return text.split('\n').map((line) => line.match(/^\s*(\d+)\s+(.+?)\s*$/)).filter(Boolean)
    .map(([, parent, name]) => ({ name, kernel: parent === '2' || name === 'kthreadd' }));
}

/** `ps -axo comm=` prints whole paths on a Mac. */
export const parseMac = (text) => text.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => ({ name: l.split('/').pop() }));

const run = (command, args) => execFileSync(command, args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });

export function running(platform = process.platform) {
  if (platform === 'win32') return parseTasklist(run('tasklist', ['/svc', '/fo', 'csv', '/nh']));
  if (platform === 'darwin') return parseMac(run('ps', ['-axo', 'comm=']));
  return parseLinux(run('ps', ['-eo', 'ppid=,comm=']));
}
