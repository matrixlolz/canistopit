// Tells whether a Windows program runs from the folder where the genuine one sits. No Node APIs here.
import { normalize } from './lookup.js';

// Entries name the usual places. Windows can also be on another drive, and its own variables say where.
const PLACES = [
  ['C:\\Windows', (env) => env.SystemRoot],
  ['C:\\Program Files', (env) => env.ProgramW6432 ?? env.ProgramFiles], // a 32-bit program finds the (x86) folder in ProgramFiles
  ['C:\\Program Files (x86)', (env) => env['ProgramFiles(x86)']],
  ['C:\\ProgramData', (env) => env.ProgramData],
  ['C:\\Users', (env) => env.PUBLIC?.replace(/\\[^\\]+$/, '')],
];

/** The folders of an entry on the computer that `env` describes. */
export function folders(e, env = {}) {
  return (e.folder ?? []).map((folder) => {
    const [usual, of] = PLACES.find(([place]) => `${folder}\\`.toLowerCase().startsWith(`${place}\\`.toLowerCase())) ?? [];
    const here = of?.(env)?.replace(/\\+$/, '');
    return here ? here + folder.slice(usual.length) : folder;
  });
}

/** The folder of a file, or null when the text isn't a whole path to one. */
function folderOf(path, env) {
  const whole = String(path ?? '').trim().replace(/^"(.*)"$/, '$1').replaceAll('/', '\\')
    .replace(/^\\(\\|\?)[?.]\\(UNC(?=\\))?/i, (all, _, network) => (network ? '\\' : ''))
    .replace(/^\\SystemRoot(?=\\)/i, () => env.SystemRoot ?? 'C:\\Windows');
  if (!/^([a-z]:|\\)\\[^\\].*[^\\]$/i.test(whole)) return null;
  const parts = [];
  for (const part of whole.split('\\').filter(Boolean)) {
    if (part === '..') parts.pop();
    else if (part !== '.') parts.push(part);
  }
  return (whole.startsWith('\\') ? '\\\\' : '') + parts.slice(0, -1).join('\\');
}

// "*" stands for any text inside one folder name, such as a version
const pattern = (folder) => new RegExp(`^${folder.split('*').map((s) => s.replace(/[\\^$.+?()[\]{}|]/g, '\\$&')).join('[^\\\\]*')}$`, 'i');

/**
 * True when the file sits directly in a folder that the entry names, and false when it sits somewhere else.
 * Null when nobody can tell: the entry names no folder, the path is missing, or it is written in a short form such as C:\PROGRA~1.
 */
export function inPlace(path, e, env = {}) {
  const folder = e.folder?.length ? folderOf(path, env) : null;
  if (!folder) return null;
  if (folders(e, env).some((f) => pattern(f).test(folder))) return true;
  return /~\d/.test(folder) ? null : false;
}

/**
 * Compares what is running with the entries. `running` is a list of { name, path }.
 * `found` holds the programs that run from another folder than their entry says, and `unread` the names that can't be compared.
 */
export function elsewhere(running, entries, env = {}) {
  const mine = entries.filter((e) => e.system === 'windows' && e.folder);
  const found = new Map();
  const unread = new Set();
  for (const { name, path } of running) {
    // Only the names that a task manager shows. An alias can be the name of another program.
    const e = mine.find((x) => x.process.some((p) => normalize(p) === normalize(name)));
    const ok = e && inPlace(path, e, env);
    if (ok === null) unread.add(name);
    else if (ok === false && !found.has(path.toLowerCase())) found.set(path.toLowerCase(), { name, path, folder: folders(e, env) });
  }
  return { found: [...found.values()], unread: [...unread] };
}
