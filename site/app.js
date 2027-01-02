import { answer, dot, el, thisSystem } from './answer.js';
import { ASK, newEntryUrl } from './links.js';
import { find, hosted, shownAs, suggest } from './lookup.js';
import { SYSTEM } from './words.js';

const input = document.querySelector('#q');
const out = document.querySelector('#out');

const links = (list) => el('ul', { className: 'links' }, ...list.map((e) => el('li', {},
  el('a', { href: `${e.id}/` }, dot(e.stop), `${e.name} (${SYSTEM[e.system]}) `, el('span', { className: 'proc', textContent: shownAs(e) })))));

const found = (e) => answer(e, el('p', {}, el('a', { href: `${e.id}/`, textContent: e.stop === 'no' ? 'See the source and what to try instead' : 'See how to turn it off and back on' })));

function show(entries) {
  const query = input.value.trim();
  if (!query) return out.replaceChildren();
  const matches = find(query, entries);
  if (matches.length) {
    const inside = hosted(query, entries);
    return out.replaceChildren(...matches.map(found), ...(inside.length ? [el('h3', { textContent: 'Services inside it' }), links(inside)] : []));
  }
  const close = suggest(query, entries);
  return out.replaceChildren(...[
    close.length > 0 && el('h3', { textContent: 'Close matches' }),
    close.length > 0 && links(close),
    el('p', {}, 'No entry for that exact name yet. If you know the program, ', el('a', { href: newEntryUrl(query, thisSystem()), textContent: 'add it' }), '. A form writes the file for you.'),
    el('p', {}, "Don't know it? ", el('a', { href: ASK, textContent: 'Ask for it' }), ', so that someone who does can write it.'),
  ].filter(Boolean));
}

const { entries } = await (await fetch('entries.json')).json();
input.addEventListener('input', () => show(entries));
document.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); show(entries); });
show(entries);
