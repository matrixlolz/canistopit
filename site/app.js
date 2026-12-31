import { newEntryUrl } from './links.js';
import { find, hosted, shownAs, suggest } from './lookup.js';
import { SYSTEM, VERDICT } from './words.js';

const input = document.querySelector('#q');
const out = document.querySelector('#out');

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter(Boolean));
  return node;
}

// Text between backticks becomes <code>
const rich = (text) => text.split('`').map((part, i) => (i % 2 ? el('code', { textContent: part }) : part));
const links = (list) => el('ul', { className: 'links' }, ...list.map((e) => el('li', {},
  el('a', { href: `${e.id}/` }, el('span', { className: `dot ${e.stop}` }), `${e.name} (${SYSTEM[e.system]}) `, el('span', { className: 'proc', textContent: shownAs(e) })))));

function answer(e) {
  return el('article', {},
    el('h2', { textContent: `${e.name} on ${SYSTEM[e.system]}` }),
    el('p', { className: `verdict ${e.stop}`, textContent: VERDICT[e.stop] }),
    el('p', {}, ...rich(e.what)),
    el('p', {}, el('strong', { textContent: 'If you stop it: ' }), ...rich(e.if_stopped)),
    el('p', {}, el('a', { href: `${e.id}/`, textContent: e.stop === 'no' ? 'See the source and what to try instead' : 'See how to turn it off and back on' })));
}

function show(entries) {
  const query = input.value.trim();
  if (!query) return out.replaceChildren();
  const found = find(query, entries);
  if (found.length) {
    const inside = hosted(query, entries);
    return out.replaceChildren(...found.map(answer), ...(inside.length ? [el('h3', { textContent: 'Services inside it' }), links(inside)] : []));
  }
  const close = suggest(query, entries);
  return out.replaceChildren(...[
    close.length > 0 && el('h3', { textContent: 'Close matches' }),
    close.length > 0 && links(close),
    el('p', {}, 'No entry for that exact name yet. If you know the program, ', el('a', { href: newEntryUrl(query), textContent: 'add it' }), '. A form writes the file for you.'),
  ].filter(Boolean));
}

const { entries } = await (await fetch('entries.json')).json();
input.addEventListener('input', () => show(entries));
document.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); show(entries); });
show(entries);
