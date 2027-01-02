// Asks the system what is running. It never stops or changes a program.
import { execFileSync } from 'node:child_process';
import { parseLinux, parseMac, parsePaths, parseTasklist } from './parse.js';

export { parseLinux, parseMac, parseTasklist };
export const SYSTEM_OF = { win32: 'windows', darwin: 'macos', linux: 'linux' };

const run = (command, args, more) => execFileSync(command, args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'], ...more });

export function running(platform = process.platform) {
  if (platform === 'win32') return parseTasklist(run('tasklist', ['/svc', '/fo', 'csv', '/nh']));
  if (platform === 'darwin') return parseMac(run('ps', ['-axo', 'comm=']));
  return parseLinux(run('ps', ['-eo', 'ppid=,comm=']));
}

/** Where each program on Windows runs from, as { name, path }. Returns null when PowerShell is missing, refuses or takes too long. */
export function paths() {
  // windowsHide also gives PowerShell a console of its own, so the encoding of yours stays as it is
  const script = '[Console]::OutputEncoding = [Text.Encoding]::UTF8; Get-CimInstance Win32_Process | Select-Object Name, ProcessId, ExecutablePath | ConvertTo-Csv -NoTypeInformation';
  const powershell = `${process.env.SystemRoot ?? 'C:\\Windows'}\\System32\\WindowsPowerShell\\v1.0\\powershell.exe`;
  try {
    const list = parsePaths(run(powershell, ['-NoProfile', '-NonInteractive', '-Command', script], { timeout: 20_000, windowsHide: true }));
    return list.length ? list : null;
  } catch { return null; }
}
