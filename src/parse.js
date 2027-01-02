// Reads lists of running programs, as the system prints them and as people paste them.
// No Node APIs here: the page that checks a whole computer runs this same file.

// Row by row, so that a heading, a prompt or a line that the terminal broke in two doesn't matter.
const CSV = /"([^"\r\n]+)","(\d+)"((?:,"[^"]*")*)/g;
// The tables of tasklist have columns of 25 and 8 characters in every language. Wrapped services start below the first one.
const TABLE = /^(.{25}) ([ \d]{7}\d)(?: (.*))?$/;
const WRAPPED = /^ {35}(\S.*)$/;
// Without /svc, the third and fourth columns are the session's name and its number
const SESSION = /^.{16} [ \d]{10}\d( |$)/;

/** Rows of { name, pid, cell } become { name, services }. */
function withServices(rows) {
  // Windows translates "N/A". A service runs in one process only, so a text that two of them share is that word.
  const seen = new Map();
  for (const { pid, cell } of rows) seen.set(cell, (seen.get(cell) ?? new Set()).add(pid));
  const none = (cell) => cell === 'N/A' || seen.get(cell).size > 1 || seen.get(cell).has('0') || seen.get(cell).has('4');
  return rows.map(({ name, cell }) => ({
    name,
    services: none(cell) ? [] : cell.split(',').map((s) => s.trim()).filter(Boolean)
      // Windows starts some services once for each person who signs in, and adds a number: cbdhsvc_4a3b2
      .map((s) => (/^svchost\.exe$/i.test(name) ? s.replace(/_[\da-f]{4,8}$/i, '') : s)),
  }));
}

/** `tasklist /svc /fo csv` prints "svchost.exe","1234","BITS,Winmgmt", with or without a heading. */
export function parseTasklist(text) {
  return withServices([...text.matchAll(CSV)].map(([, name, pid, rest]) => {
    const cells = [...rest.matchAll(/"([^"]*)"/g)].map((m) => m[1].replace(/[\r\n]+/g, ''));
    return { name, pid, cell: cells.length === 1 ? cells[0] : '' };
  }));
}

/** `tasklist /svc` and `tasklist` print tables. */
function parseTable(lines) {
  const rows = [];
  for (const line of lines) {
    const [, name, pid, cell = ''] = line.match(TABLE) ?? [];
    // The table cuts long names after 25 characters, often in the middle of ".exe"
    if (name?.trim()) rows.push({ name: name.trim().replace(/^(?=.{25}$)(.+)\.e?x?$/i, '$1.exe'), pid: pid.trim(), cell: SESSION.test(cell) ? '' : cell.trim() });
    else if (rows.length && WRAPPED.test(line)) rows.at(-1).cell += ` ${line.trim()}`;
  }
  return withServices(rows);
}

/** PowerShell's ConvertTo-Csv with Name, ProcessId and ExecutablePath. Windows keeps some paths to itself, and those are left out. */
export const parsePaths = (text) => [...text.matchAll(/^\uFEFF?"([^"\r\n]+)","\d+",(?:"([^"\r\n]*)")?\r?$/gm)].map(([, name, path]) => ({ name, path: path || undefined }));

/** `ps -eo ppid=,comm=`. Children of process 2 are threads of the Linux kernel, so only those with an entry matter. */
export function parseLinux(text) {
  return text.split(/\r?\n/).map((line) => line.match(/^\s*(\d+)\s+(.+?)\s*$/)).filter(Boolean)
    .map(([, parent, name]) => ({ name, kernel: parent === '2' || name === 'kthreadd' }));
}

/** `ps -axo comm=` prints whole paths on a Mac. */
export const parseMac = (text) => text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => ({ name: l.split('/').pop() }));

// What a terminal shows around the list: an empty prompt, or one with something typed after it
const PROMPT = /[>$%#❯]\s*$|^(PS )?[A-Z]:\\[^>]*>|^(\(\S+\) )?\[?[\w.-]+@[\w.-]+[\s:].*[$%#] |^[➜❯]/i;
const COMMAND = {
  windows: /(^|>\s*)tasklist(\s*$|(\.exe)?\s+[/|>-])/i, // "tasklist.exe" alone is the program itself, which is also running
  unix: /(^|[$%#❯]\s*)ps(\s+-?[a-z]+\b|\s*\|)|\bps\s+-\w+\s+\S*comm=/i,
};
const HEADING = /^\s*(PPID\s+)?(COMMAND|COMM|CMD)\s*$/;

/** The lines of the list itself. What stands above the command, such as the greeting of a terminal, isn't part of it. */
function listed(lines, command) {
  const parts = [[]];
  for (const line of lines) {
    if (command.test(line)) parts.push([]);
    else if (!PROMPT.test(line) && !HEADING.test(line)) parts.at(-1).push(line);
  }
  return parts.length === 1 ? parts[0] : parts.slice(1).reverse().find((p) => p.length) ?? [];
}

// The rows of `ps aux`, `ps -ef` and `ps ax`. Each keeps the command with its options as the last part.
const TIME = String.raw`\d[\d-]*:[\d:.,]+`;
const PS = [
  new RegExp(String.raw`^\s*\S+\s+\d+\s+\d+[.,]\d+\s+\d+[.,]\d+\s+\d+\s+\d+\s+\S+\s+\S+\s+\S+\s+${TIME}\s+(.+)$`),
  new RegExp(String.raw`^\s*\S+\s+\d+\s+\d+\s+\d+\s+\S+\s+\S+\s+${TIME}\s+(.+)$`),
  new RegExp(String.raw`^\s*\d+\s+\S+\s+(?:[A-Z]\S*\s+)?${TIME}\s+(.+)$`),
];
// Threads of the Linux kernel whose name alone shows it, such as "kworker/0:1", "kworker/R-rcu_gp" and "jbd2/sda1-8"
const THREAD = /^(jbd2\/|[\w-]+\/(u?\d|R-)|kthreadd$)/;

/** "/usr/sbin/cupsd -l" is cupsd, and "[kauditd]" is a thread of the Linux kernel. */
function fromCommand(text, system) {
  const command = text.trim().replace(/ <defunct>$/, ''); // a program that has ended already
  const thread = command.match(/^\[(.+)\]$/)?.[1] ?? (THREAD.test(command) ? command : null);
  if (thread) return { name: thread, kernel: true };
  const words = command.split(/\s+/);
  let [path] = words;
  if (/\/(python[\d.]*|perl|bash|sh)$/.test(path) && words[1]?.startsWith('/')) [, path] = words; // a script
  else if (system === 'macos' && path.startsWith('/')) [path] = command.match(/^.*?(?= [-/]|$)/); // folders and apps on a Mac can have spaces in their names
  const name = path.split('/').pop();
  return { name: (path.includes('.app/') ? name : name.split(' ')[0]).replace(/^-|:$/g, '') };
}

/**
 * Reads whatever people paste: the output of `tasklist` or `ps` in its usual forms, with the prompt around it or not,
 * or one name on each line. Returns { name, services } or { name, kernel } for `explain`.
 */
export function parseList(text, system) {
  if (text.includes('\0')) return []; // not a text file
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
  const most = (found, of) => found.length * 2 >= of.length;
  if (system === 'windows') {
    const rows = parseTasklist(text);
    if (rows.length) return rows;
    const table = parseTable(lines);
    if (table.length) return table;
    // One name or path on each line, or a table that has lost its spaces, where the names start below the line of "="
    const list = listed(lines, COMMAND.windows);
    return list.slice(list.findIndex((l) => /^\s*=+( +=+)+\s*$/.test(l)) + 1).map((l) => l.replace(/"/g, '').trim())
      .map((l) => ({ name: (l.match(/^.+?\.exe\b|^.+?(?=\s+\d+\s)/i)?.[0] ?? l).split('\\').pop(), services: [] }));
  }
  for (const row of PS) {
    const found = lines.map((l) => l.match(row)).filter(Boolean);
    if (most(found, lines)) return found.map(([, command]) => fromCommand(command, system));
  }
  const list = listed(lines, COMMAND.unix);
  if (system === 'macos') return parseMac(list.join('\n')).map(({ name }) => ({ name: name.replace(/^-/, '') })); // "-zsh" is a shell that someone signed in to
  const withParent = parseLinux(list.join('\n'));
  return most(withParent, list) ? withParent : list.map((l) => l.trim()).map((l) => ({ name: l.replace(/^\/.*\//, ''), kernel: THREAD.test(l) }));
}

/** The text of a file. PowerShell on Windows writes UTF-16, and marks it with the first two bytes. */
export function decode(bytes) {
  const [a, b] = bytes;
  return new TextDecoder(a === 0xff && b === 0xfe ? 'utf-16le' : a === 0xfe && b === 0xff ? 'utf-16be' : 'utf-8').decode(bytes);
}
