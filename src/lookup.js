// Finds the entry for a process name. No Node APIs here: the website runs this same file.

const HOST = 'svchost'; // one Windows program that runs many services

/** "C:\Windows\System32\SearchIndexer.exe" and "searchindexer" are the same process. */
export function normalize(name) {
  const text = String(name).replace(/\s*[®™]/g, '').trim().replace(/^["'[]+|["'\]]+$/g, '').toLowerCase();
  const thread = text.match(/^(jbd2(?=\/)|[a-z_]+(?=\/(u?\d|r-)))/); // Linux shows kernel threads as "kworker/0:1-events" or "jbd2/sda1-8"
  if (thread) return thread[1];
  // Task Manager writes "Steam (32 bit) (5)" and "Service Host: Clipboard User Service_4a3b2", and systemd writes "cups.service"
  return text.replace(/( \((\d+|32 bit)\))+$/, '').replace(/^service host: *(.*?)(_[\da-f]{4,8})?$/, '$1')
    .split(/[\\/]/).pop().replace(/\.(exe|service|socket)$/, '');
}

/** True for a service that runs inside svchost.exe, where the process name alone doesn't say which one it is. */
export const isHosted = (e) => Boolean(e.service) && e.process.some((p) => normalize(p) === HOST);

/** What people see in their task manager: the program, or the service when the program is only a host. */
export const shownAs = (e) => (isHosted(e) ? e.service : e.process[0]);

/** Normalized names that can answer a lookup, including the display name. */
export const names = (e) => [
  ...(isHosted(e) ? [] : e.process), ...(e.service ? [e.service] : []), ...(e.units ?? []).map((u) => u.replace(/\.\w+$/, '')), ...(e.aliases ?? []), e.name,
].map(normalize);

// Linux cuts process names after 15 characters, so "systemd-journald" shows up as "systemd-journal".
/** Every lookup key for a normalized name (Linux also exposes a 15-character prefix). */
export const keysForName = (key, system) => system === 'linux' && key.length > 15 ? [key, key.slice(0, 15)] : [key];

/** Entries for one name. The given system's own entries come first. */
export function find(query, entries, system) {
  const q = normalize(query);
  if (!q) return [];
  return entries
    .filter((e) => names(e).some((key) => keysForName(key, e.system).includes(q)))
    .sort((a, b) => (b.system === system) - (a.system === system));
}

/** The services with an entry that run inside svchost.exe. */
export const hosted = (query, entries) => (normalize(query) === HOST ? entries.filter(isHosted) : []);

// One missing, extra or replaced letter, or two swapped ones.
function oneTypo(a, b) {
  if (a.length > b.length) return oneTypo(b, a);
  if (b.length - a.length > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length !== b.length) return a.slice(i) === b.slice(i + 1);
  return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

/** Entries that nearly match, for when there is no exact one. */
export function suggest(query, entries) {
  const q = normalize(query);
  if (q.length < 3) return [];
  return entries.filter((e) => names(e).some((key) => key.includes(q) || (key.length > 3 && q.includes(key)) || (q.length > 3 && oneTypo(q, key)))).slice(0, 5);
}

/**
 * Sorts what is running into entries and unknown names.
 * `running` is a list of { name, services, kernel }, where services are the Windows services inside that process.
 * Threads of the Linux kernel have no program to look up, so without an entry they don't count as unknown.
 */
export function explain(running, entries, system) {
  const own = entries.filter((e) => e.system === system);
  const known = new Set();
  const unknown = new Set();
  for (const { name, services = [], kernel } of running) {
    const isHost = normalize(name) === HOST;
    const found = find(name, own);
    found.forEach((e) => known.add(e));
    for (const service of services) {
      const inside = find(service, own);
      inside.forEach((e) => known.add(e));
      if (isHost && !inside.length) unknown.add(`svchost.exe (${service})`);
    }
    if (!found.length && !kernel && !isHost && !services.some((s) => find(s, own).length)) unknown.add(name);
  }
  const byName = (a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' });
  return {
    known: [...known].sort((a, b) => byName(a.name, b.name)),
    unknown: [...unknown].sort(byName),
  };
}
