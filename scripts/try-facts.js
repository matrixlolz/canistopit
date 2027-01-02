// Compares the Windows entries with the machine that this runs on: where each program is, which program runs a service, and how the
// service starts. A clean machine holds only genuine programs, so whatever differs is a mistake in the entry. This only reads.
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { release, version } from 'node:os';
import { fileURLToPath } from 'node:url';
import { find, isHosted, normalize } from '../src/lookup.js';
import { paths } from '../src/running.js';
import { elsewhere, inPlace } from '../src/where.js';
import { loadChecked, safe } from './check.js';

// Windows keeps spare copies of its files here. They don't run from these folders.
const SPARE = /^(WinSxS|servicing|SoftwareDistribution|Windows\.old)$/i;
// Drivers and installers put copies into folders with a made-up name
const MADE_UP = /\\(DriverStore|Temp|\$PatchCache\$)\\|\{/i;
const START = { AUTO_START: 'auto', 'AUTO_START (DELAYED)': 'delayed-auto', DEMAND_START: 'demand' };
const fileOf = (path) => path.split('\\').pop().toLowerCase();
const unique = (list) => [...new Set(list)];

/** Every file below a folder whose name is in `wanted`. `read` lists a folder as [{ name, folder }]. */
export function search(root, wanted, read) {
  const found = [];
  const todo = [root];
  while (todo.length) {
    const at = todo.pop();
    for (const { name, folder } of read(at)) {
      if (folder) { if (!SPARE.test(name)) todo.push(`${at}\\${name}`); }
      else if (wanted.has(name.toLowerCase())) found.push(`${at}\\${name}`);
    }
  }
  return found;
}

/** What the files on a machine say about the entries with a "folder": a line for each program, and the ones that are wrong. */
export function compareFolders(entries, files, env) {
  const lines = [];
  const wrong = [];
  for (const e of entries.filter((x) => x.folder)) {
    for (const name of e.process) {
      const found = files.filter((f) => fileOf(f) === name.toLowerCase());
      const right = found.filter((f) => inPlace(f, e, env));
      const other = found.filter((f) => !right.includes(f));
      if (right.length) lines.push(`${name}: ${right.join(', ')}${other.length ? ` (also ${other.join(', ')})` : ''}`);
      else if (found.length) wrong.push(`entries/${e.id}.yaml: ${name} isn't in ${e.folder.join(' or ')}. This machine has it in ${other.join(', ')}`);
    }
  }
  return { lines, wrong };
}

/** The false alarms that `canistopit --running` would give on this machine. */
export const alarms = (found) => found.map(({ name, path, folder }) => `${name} runs from ${path}, and its entry says ${folder.join(' or ')}`);

/** What `sc.exe qc` says about a service. Its command can have quotes, spaces and options. */
export function readService(text) {
  const value = (label) => text.match(new RegExp(`^\\s*${label}\\s*: (.*)$`, 'm'))?.[1].trim() ?? '';
  const command = value('BINARY_PATH_NAME');
  const path = command.match(/^"([^"]+)"/)?.[1] ?? command.match(/^.+?\.exe(?=\s|$)/i)?.[0] ?? command.split(' ')[0];
  return { program: path.split('\\').pop(), start: value('START_TYPE').replace(/^\d+\s+/, '').replace(/\s+/g, ' ') };
}

/** Compares the entries for a service with this machine. `ask` gives what readService returns, a text when that fails, or null without that service. */
export function compareServices(entries, ask) {
  const lines = [];
  const wrong = [];
  const missing = [];
  for (const e of entries.filter((x) => x.service)) {
    const now = ask(e.service);
    if (!now?.program) { missing.push(now ? `${e.service} (${now})` : e.service); continue; }
    lines.push(`${e.service}: ${now.program}, ${now.start}`);
    if (!e.process.some((p) => normalize(p) === normalize(now.program))) wrong.push(`entries/${e.id}.yaml: ${now.program} runs ${e.service} on this machine, and "process" says ${e.process.join(', ')}`);
    // GitHub switches some services off on its machines, which says nothing about yours
    if (e.start && now.start !== 'DISABLED' && START[now.start] !== e.start) wrong.push(`entries/${e.id}.yaml: ${e.service} is ${now.start} on this machine, and "start" says ${e.start}`);
  }
  return { lines, wrong, missing };
}

/**
 * For the entries that could still get a "folder": where this machine has their program, with "*" in place of a version.
 * It leaves out programs that only have places with a version, because one machine doesn't show which part of those stays the same.
 */
export function places(entries, files) {
  return entries.filter((e) => !e.folder && !isHosted(e)).flatMap((e) => {
    const found = e.process.map((name) => files.filter((f) => fileOf(f) === name.toLowerCase() && !MADE_UP.test(f))
      .map((f) => f.split('\\').slice(0, -1).map((part) => part.replace(/\d+(\.\d+)+.*$/, '*')).join('\\')));
    const folders = unique(found.flat());
    const absent = e.process.filter((_, i) => !found[i].length);
    return folders.some((f) => !f.includes('*')) ? [`${e.id}: [${folders.join(', ')}]${absent.length ? `, without ${absent.join(', ')}` : ''}`] : [];
  });
}

/** Names that the "Processes" tab shows, and that don't find their entry. They belong in "aliases". `shown` holds { file, title }. */
export function unnamed(entries, shown) {
  return unique(entries.filter((e) => !isHosted(e)).flatMap((e) => shown
    .filter(({ file, title }) => title && e.process.some((p) => p.toLowerCase() === fileOf(file)) && !find(title, entries).includes(e))
    .map(({ file, title }) => `${e.id}: ${fileOf(file)} is called "${title}"`)));
}

/** Messages that GitHub shows on the run's own page. It cuts each after 4096 characters, so a long list goes in parts. */
export function annotations(kind, title, lines, most) {
  const parts = [];
  for (const line of lines) {
    if (parts.length && parts.at(-1).length + line.length < 4000) parts[parts.length - 1] += `\n${line}`;
    else parts.push(line);
  }
  return parts.slice(0, most).map((part, i) => `::${kind} title=${title}${parts.length > 1 ? ` (${i + 1} of ${parts.length})` : ''}::${safe(part)}`);
}

/** Windows Server can start services in another way than the Windows that people have at home. */
export const isHome = (name, build) => !/server/i.test(name) && Number(build.split('.')[2]) >= 22000;

function list(at) {
  // Some folders are closed to everyone. Links come back as neither a folder nor a file, which keeps the search from going in circles.
  try { return readdirSync(`${at}\\`, { withFileTypes: true }).filter((d) => d.isDirectory() || d.isFile()).map((d) => ({ name: d.name, folder: d.isDirectory() })); } catch { return []; }
}

function ask(service) {
  const { status, stdout, error } = spawnSync(`${process.env.SystemRoot}\\System32\\sc.exe`, ['qc', service], { encoding: 'utf8', timeout: 30_000 });
  if (status === 1060) return null; // Windows has no such service
  return status === 0 ? readService(stdout) : error?.message ?? stdout.trim().replace(/\s+/g, ' ');
}

/** The name that Task Manager shows for each file, which its maker wrote into it. */
function titles(files) {
  const script = "[Console]::OutputEncoding = [Text.Encoding]::UTF8; [Console]::In.ReadToEnd() -split \"`n\" | ForEach-Object { '{0}|{1}' -f $_, (Get-Item -LiteralPath $_ -Force).VersionInfo.FileDescription }";
  const { stdout } = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { encoding: 'utf8', input: files.join('\n'), timeout: 60_000, windowsHide: true });
  return (stdout ?? '').split(/\r?\n/).filter(Boolean).map((l) => l.split('|')).map(([file, title]) => ({ file, title: title?.trim() }));
}

function main() {
  if (process.platform !== 'win32') return console.log('This compares entries for Windows, so there is nothing to compare on this system.');
  const { env } = process;
  const entries = loadChecked().filter((e) => e.system === 'windows');
  const programs = unique(entries.filter((e) => !isHosted(e)).flatMap((e) => e.process).filter((p) => /\.\w+$/.test(p)));
  const wanted = new Set(programs.map((p) => p.toLowerCase()));
  const roots = unique([env.SystemRoot, env.ProgramW6432 ?? env.ProgramFiles, env['ProgramFiles(x86)'], env.ProgramData].filter(Boolean));
  const files = roots.flatMap((root) => search(root, wanted, list));
  const show = (title, lines) => console.log(`\n${title}\n${lines.map((l) => `  ${l}`).join('\n') || '  None'}`);

  const folders = compareFolders(entries, files, env);
  const services = compareServices(entries, ask);
  const now = paths();
  const { found, unread } = elsewhere(now ?? [], entries, env);
  const home = isHome(version(), release());
  const wrong = [...folders.wrong, ...alarms(found), ...(now ? [] : ["PowerShell didn't say where the running programs are"]), ...(home ? services.wrong : [])];
  const differs = home ? [] : services.wrong;

  const here = new Set(files.map(fileOf));
  const absent = [...programs.filter((p) => !here.has(p.toLowerCase())), ...services.missing];
  const could = places(entries, files);
  const names = unnamed(entries, titles(files));
  console.log(`${version()}, ${release()}. Compared ${entries.length} entries and ${now?.length ?? 0} running programs.`);
  show('In the folder that the entry names', folders.lines);
  show('Services', services.lines);
  show("Windows didn't say where these run from", unread);
  show('Not on this machine', absent);
  show('Entries without a folder, and where their programs are', could);
  show('Names in Task Manager that find no entry', names);
  show('Different on Windows Server, which is fine', differs);
  show('Wrong', wrong);

  if (env.GITHUB_ACTIONS) {
    const rows = absent.map((_, i) => (i % 10 ? '' : absent.slice(i, i + 10).join(', '))).filter(Boolean);
    const summary = ['Not on this machine:', ...(rows.length ? rows : ['none']), ...differs.map((l) => `Different, which is fine on Windows Server: ${l}`)];
    for (const line of [
      ...annotations('error', `Facts that differ on ${version()}`, wrong, 3),
      ...annotations('notice', `Facts on ${version()}`, summary, 2),
      ...annotations('notice', `Names in Task Manager that find no entry on ${version()}`, names, 1),
      ...annotations('notice', `Where programs without a folder are on ${version()}`, could, 3),
    ]) console.log(line);
  }
  process.exitCode = wrong.length ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
