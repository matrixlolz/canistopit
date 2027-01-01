// Turns the answers from the website's form into an entry. No Node APIs here.
import { REPO } from './links.js';

const split = (text, by) => String(text ?? '').split(by).map((s) => s.trim()).filter(Boolean);

/** `answers` holds the text of each form field. Empty ones are left out of the entry. */
export function draft(answers, today) {
  const text = (k) => String(answers[k] ?? '').trim().replace(/\s+/g, ' ');
  const { system } = answers;
  const stop = text('stop');
  const entry = { name: text('name'), process: split(answers.process, /[,\n]/) };
  if (system === 'windows') entry.service = text('service');
  if (stop === 'yes' || stop === 'depends') {
    if (entry.service) entry.start = text('start');
    else if (system === 'linux' && text('units')) entry.units = split(answers.units, /[\s,]+/);
    else Object.assign(entry, { turn_off: split(answers.turn_off, '\n'), turn_on: split(answers.turn_on, '\n') });
  }
  Object.assign(entry, { what: text('what'), stop, if_stopped: text('if_stopped'), try_first: text('try_first'), note: text('note') });
  entry.sources = text('url') || text('says') ? [{ url: text('url'), says: text('says') }] : undefined;
  entry.checked = today;
  if (text('by')) entry.by = [text('by').replace(/^@/, '')];
  for (const [k, v] of Object.entries(entry)) if (v === undefined || v === '' || (Array.isArray(v) && !v.length)) delete entry[k];
  return entry;
}

/** The name for the entry's file, such as "print-spooler". */
export const fileName = (name) => String(name ?? '').toLowerCase().replace(/\.exe$/, '').replace(/[^a-z0-9._]+/g, '-').slice(0, 60).replace(/^[-._]+|[-._]+$/g, '') || 'new-entry';

// Text that YAML could read as something else goes in quotes. A JSON string is also a YAML string.
const PLAIN = /^[A-Za-z][\w .()'/&+@-]*[\w.)]$|^[A-Za-z]$/;
const WORDS = /^(true|false|null|yes|no|on|off)$/i;
const scalar = (v, inList) => (PLAIN.test(v) && !WORDS.test(v) ? v : !inList && /^https:\/\/[\w./%?=&~+-]+$/.test(v) ? v : JSON.stringify(v));

export function toYaml(entry) {
  return `${Object.entries(entry).flatMap(([k, v]) => {
    if (k === 'sources') return ['sources:', ...v.flatMap((s) => [`  - url: ${scalar(s.url)}`, `    says: ${scalar(s.says)}`])];
    if (k === 'turn_off' || k === 'turn_on') return [`${k}:`, ...v.map((s) => `  - ${scalar(s)}`)];
    if (Array.isArray(v)) return `${k}: [${v.map((s) => scalar(s, true)).join(', ')}]`;
    return `${k}: ${k === 'stop' || k === 'checked' ? v : scalar(v)}`;
  }).join('\n')}\n`;
}

/** GitHub's own page for adding a file, with the entry filled in. */
export const githubUrl = (system, entry) => `${REPO}/new/main/entries/${system}?${new URLSearchParams({ filename: `${fileName(entry.service ?? entry.process[0])}.yaml`, value: toYaml(entry) })}`;
