// The page at check/: sorts a pasted list of running programs, all in the browser.
// Its promise is that the list goes nowhere. So entries.json is the only thing it asks for, and it stores nothing.
import { dot, el, rich, thisSystem } from './answer.js';
import { ASK, newEntryUrl } from './links.js';
import { explain, shownAs } from './lookup.js';
import { decode, parseList } from './parse.js';

const box = document.querySelector('#list');
const file = document.querySelector('#file');
const summary = document.querySelector('#summary');
const out = document.querySelector('#out');
const radios = [...document.querySelectorAll('input[name=system]')];
const LONG = 10;

const system = () => radios.find((r) => r.checked).value;

const count = (n, one, many) => (n ? (n === 1 ? one : many.replace('#', n)) : '');
function sentence(off, keep, unknown) {
  if (!off && !keep) return `${count(unknown, 'This one has no entry yet.', 'None of these # names has an entry yet.')} Is the right system chosen above?`;
  return [
    count(off, "You can turn off 1 of these if you don't use it.", "You can turn off # of these if you don't use them.") || 'There is nothing here that you can turn off.',
    count(keep, '1 should keep running.', '# should keep running.'),
    count(unknown, '1 has no entry yet.', '# have no entry yet.'),
  ].filter(Boolean).join(' ');
}

const link = (e) => el('a', { href: `../${e.id}/` }, dot(e.stop), `${e.name} `, el('span', { className: 'proc', textContent: shownAs(e) }));
const fold = (title, n, ...inside) => el('details', { open: n <= LONG }, el('summary', { textContent: `${title} (${n})` }), ...inside);

let entries = null;

function show() {
  const text = box.value;
  if (!entries || !text.trim()) { summary.textContent = ''; return out.replaceChildren(); }
  const { known, unknown } = explain(parseList(text, system()), entries, system());
  const off = known.filter((e) => e.stop !== 'no');
  const keep = known.filter((e) => e.stop === 'no');
  if (!known.length && !unknown.length) {
    summary.textContent = 'There are no names in this text yet. Paste what the command printed.';
    return out.replaceChildren();
  }
  summary.textContent = sentence(off.length, keep.length, unknown.length);
  out.replaceChildren(...[
    off.length > 0 && el('h2', { textContent: "You can turn these off if you don't use them" }),
    off.length > 0 && el('ul', { className: 'off' }, ...off.map((e) => el('li', {}, link(e), el('p', {}, 'If you stop it: ', ...rich(e.if_stopped))))),
    keep.length > 0 && fold('Leave these running', keep.length, el('ul', { className: 'links' }, ...keep.map((e) => el('li', {}, link(e))))),
    unknown.length > 0 && fold('No entry yet', unknown.length,
      el('p', {}, "Do you know one of these? Open it here and fill in the form, so that the next person gets an answer. If you don't know it, you can ", el('a', { href: ASK, textContent: 'ask for it' }), '. Leave out names that are private.'),
      el('ul', { className: 'links' }, ...unknown.map((name) => el('li', {}, el('a', { href: `../${newEntryUrl(name, system())}` }, el('span', { className: 'cmd', textContent: name })))))),
  ].filter(Boolean));
}

function choose() {
  for (const part of document.querySelectorAll('[data-system]')) part.hidden = part.dataset.system !== system();
  show();
}

async function read(given) {
  if (!given) return;
  box.value = given.size > 5_000_000 ? '' : decode(new Uint8Array(await given.arrayBuffer()));
  show();
  if (!box.value) summary.textContent = 'That file is empty, or too large to be a list of programs.';
}

for (const r of radios) {
  r.checked = r.value === thisSystem();
  r.addEventListener('change', choose);
}
box.addEventListener('input', show);
file.addEventListener('change', () => read(file.files[0]));
// Without this, a browser opens a dropped file in place of the page
const holdsFile = (event) => [...event.dataTransfer.types].includes('Files');
document.addEventListener('dragover', (event) => { if (holdsFile(event)) event.preventDefault(); });
document.addEventListener('drop', (event) => {
  if (!holdsFile(event)) return;
  event.preventDefault();
  read(event.dataTransfer.files[0]);
});
choose();

try {
  const reply = await fetch('../entries.json');
  if (!reply.ok) throw new Error(reply.status);
  ({ entries } = await reply.json());
  show();
} catch {
  summary.textContent = "The entries didn't load. Reload this page to try again.";
}
