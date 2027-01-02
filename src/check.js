// The rules for an entry. A wrong "you can stop it" could break someone's computer, so they are strict.
// No Node APIs here: the form on the website runs this same file.
import { isHosted, keysForName, names, normalize } from './lookup.js';

const FIELDS = {
  name: 'text', process: 'list', service: 'text', start: 'text', units: 'list', folder: 'list', aliases: 'list', what: 'text', stop: 'text', if_stopped: 'text',
  try_first: 'text', turn_off: 'list', turn_on: 'list', note: 'text', sources: 'sources', checked: 'text', by: 'list',
};
const REQUIRED = ['name', 'process', 'what', 'stop', 'if_stopped', 'sources', 'checked'];
const TEXT = ['what', 'if_stopped', 'try_first', 'note'];
const WAYS = ['start', 'units', 'turn_off', 'turn_on'];
const START = ['auto', 'delayed-auto', 'demand'];
// From C:\ on, without a backslash at the end and without signs that Windows doesn't allow. "*" stands for any text inside one name.
const FOLDER = /^C:(\\[^\\/:"'<>|?]+)+$/;
// Commands belong between backticks, where they are compared with rules/commands.yaml
const COMMAND = /\b(sudo|rm -|del \/|reg (add|delete)|sc(\.exe)? (config|delete|stop)|net (stop|start)|taskkill|kill(all)? -|powershell|curl|wget|chmod|launchctl|systemctl|Set-Service|Stop-Service|Stop-Process)\b/i;

const isText = (v) => typeof v === 'string' && v.trim() !== '';

/** True when the address is on the site, or on a part of it when the rule names a path. */
function onSite(url, rule) {
  const [host, ...path] = rule.toLowerCase().split('/');
  const sameHost = url.hostname === host || url.hostname.endsWith(`.${host}`);
  return sameHost && `${url.pathname}/`.toLowerCase().startsWith(path.length ? `/${path.join('/')}` : '/');
}

export function check(entries, rules, today = new Date().toISOString().slice(0, 10)) {
  const errors = [];
  const seen = new Map();
  for (const e of entries) {
    const bad = (m) => errors.push(`entries/${e.id}.yaml: ${m}`);
    const before = errors.length;
    for (const f of REQUIRED) if (e[f] === undefined || e[f] === null) bad(`"${f}" is missing`);
    for (const [k, v] of Object.entries(e)) {
      if (k === 'id' || k === 'system' || v === undefined || v === null) continue;
      const type = FIELDS[k];
      if (!type) bad(`unknown field "${k}". The fields are ${Object.keys(FIELDS).join(', ')}`);
      else if (type === 'text' && !isText(v)) bad(`"${k}" must be text. Put quotes around it if it looks like a number, or like yes or no`);
      else if (type === 'list' && !(Array.isArray(v) && v.length && v.every(isText))) bad(`"${k}" must be a list, such as [${isText(v) ? v : 'first, second'}]`);
      else if (type === 'sources' && !(Array.isArray(v) && v.length && v.every((s) => isText(s?.url) && isText(s?.says)))) bad('every source needs "url" and "says"');
    }
    if (errors.length > before) continue;

    // The answer
    if (!['yes', 'depends', 'no'].includes(e.stop)) bad('"stop" must be yes, depends or no');
    // Validate every name lookup can match, plus the actual process names. Only the
    // svchost.exe process of a hosted service is exempt: its aliases and display
    // name can still match the host itself and must not receive a stoppable answer.
    const processNames = e.process.map(normalize).filter((n) => !isHosted(e) || n !== 'svchost');
    const own = new Set([...names(e), ...processNames].flatMap((n) => keysForName(n, e.system)));
    const protectedKeys = new Set((rules.protected[e.system] ?? []).flatMap((p) => keysForName(normalize(p), e.system)));
    const locked = [...own].filter((n) => protectedKeys.has(n));
    if (locked.length && e.stop !== 'no') bad(`${locked.join(', ')} is on the protected list, so "stop" must be no`);

    // The way off and back on
    if (e.stop === 'no') {
      const extra = WAYS.filter((k) => e[k]);
      if (extra.length) bad(`"stop" is no, so leave out ${extra.join(', ')}`);
    } else {
      const ways = [Boolean(e.service || e.start), Boolean(e.units), Boolean(e.turn_off || e.turn_on)].filter(Boolean).length;
      if (ways !== 1) bad('say how to turn it off and on in one way: "service" with "start" on Windows, "units" on Linux, or "turn_off" with "turn_on"');
      else if (e.service || e.start) {
        if (e.system !== 'windows') bad('"service" is for Windows. On Linux, use "units"');
        if (!e.service || !START.includes(e.start)) bad(`"service" needs "start", which is how it normally starts: auto (Automatic), delayed-auto (Automatic, Delayed Start) or demand (Manual)`);
      } else if (e.units) {
        if (e.system !== 'linux') bad('"units" is for Linux');
      } else if (!e.turn_off || !e.turn_on) bad('"turn_off" and "turn_on" go together, so that people can go back');
    }
    if (e.service && !/^[\w.-]{1,80}$/.test(e.service)) bad('"service" must be the short service name, such as WSearch');
    // A service's own name has no ending, and its program has one. With the name in "process", nobody would see which program it is
    if (e.service && e.process.some((p) => !/\.\w+$/.test(p))) bad('"process" must be the program that runs the service, such as svchost.exe');
    for (const u of e.units ?? []) if (!/^[\w@.-]{1,80}\.(service|socket|path|timer)$/.test(u)) bad(`"${u}" is not a unit name, such as cups.service`);

    // The folder of the genuine file
    if (e.folder) {
      if (e.system !== 'windows') bad('"folder" is for Windows');
      if (isHosted(e)) bad('leave out "folder", because svchost.exe has its own entry');
      for (const f of e.folder) {
        if (f.length >= 160 || f.includes('..') || !FOLDER.test(f)) bad(`"folder" must be a whole path without the file, such as C:\\Windows\\System32, not ${f}`);
        else if (/^C:\\Users\\(?!\*\\)/i.test(f)) bad(`"folder" must not hold anyone's own name. Write C:\\Users\\* and the rest`);
      }
    }

    // The words
    for (const name of e.by ?? []) if (!/^[a-z\d](-?[a-z\d]){0,38}$/i.test(name)) bad(`"by" must be a GitHub name, such as octocat, not ${name}`);
    for (const k of TEXT) if (e[k]?.length > 260) bad(`"${k}" is too long. Keep it under 260 characters`);
    for (const text of [...TEXT.map((k) => e[k]), ...(e.turn_off ?? []), ...(e.turn_on ?? [])].filter(Boolean)) {
      text.split('`').forEach((part, i) => {
        if (i % 2 && !rules.commands.includes(part)) bad(`the command \`${part}\` is not in rules/commands.yaml`);
        if (!(i % 2) && COMMAND.test(part)) bad(`"${part.match(COMMAND)[0]}" looks like a command. For a service, give its name and the tool writes the command`);
      });
    }

    // The sources
    for (const { url, says } of e.sources) {
      let link;
      try { link = new URL(url); } catch { bad(`"${url}" is not a link`); continue; }
      if (link.protocol !== 'https:') bad(`"${url}" must start with https://`);
      else if (rules.sources.not_these.some((s) => onSite(link, s))) bad(`${url} is a forum, where anyone can post. Link the maker's own page`);
      else if (!(rules.sources[e.system] ?? []).some((s) => onSite(link, s))) bad(`${link.hostname} is not in rules/sources.yaml. If it is the maker's own site, add it there`);
      if (says.trim().split(/\s+/).length < 4) bad('"says" should state what the page says, in a short sentence');
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(e.checked) || Number.isNaN(Date.parse(e.checked)) || e.checked > today) bad('"checked" must be the day you read the source, such as 2026-12-31');

    for (const n of own) {
      const key = `${e.system}/${n}`;
      if (seen.has(key)) bad(`${n} is already in entries/${seen.get(key)}.yaml`);
      else seen.set(key, e.id);
    }
  }
  return errors;
}
