// Shows an answer on a page. The lookup and the form's preview both use it.
import { SYSTEM, VERDICT } from './words.js';

export function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter(Boolean));
  return node;
}

/** The coloured mark of an answer. Its colour says nothing to a screen reader, so it has words too. */
export function dot(stop) {
  const node = el('span', { className: `dot ${stop}` });
  node.setAttribute('role', 'img');
  node.setAttribute('aria-label', VERDICT[stop]);
  return node;
}

/** The system of this browser. Phones and anything unusual count as Windows, which most people look up. */
export const thisSystem = (userAgent = navigator.userAgent) => (/Macintosh/.test(userAgent) ? 'macos' : /X11/.test(userAgent) ? 'linux' : 'windows');

// Text between backticks becomes <code>
export const rich = (text) => text.split('`').map((part, i) => (i % 2 ? el('code', { textContent: part }) : part));
export const fact = (label, text) => text && el('p', {}, el('strong', { textContent: `${label} ` }), ...rich(text));

export const answer = (e, ...more) => el('article', {},
  el('h2', { textContent: `${e.name} on ${SYSTEM[e.system]}` }),
  VERDICT[e.stop] && el('p', { className: `verdict ${e.stop}`, textContent: VERDICT[e.stop] }),
  el('p', {}, ...rich(e.what)),
  fact('If you stop it:', e.if_stopped),
  ...more);
