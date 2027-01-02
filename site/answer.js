// Shows an answer on a page. The lookup and the form's preview both use it.
import { SYSTEM, VERDICT } from './words.js';

export function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter(Boolean));
  return node;
}

// Text between backticks becomes <code>
export const rich = (text) => text.split('`').map((part, i) => (i % 2 ? el('code', { textContent: part }) : part));
export const fact = (label, text) => text && el('p', {}, el('strong', { textContent: `${label} ` }), ...rich(text));

export const answer = (e, ...more) => el('article', {},
  el('h2', { textContent: `${e.name} on ${SYSTEM[e.system]}` }),
  VERDICT[e.stop] && el('p', { className: `verdict ${e.stop}`, textContent: VERDICT[e.stop] }),
  el('p', {}, ...rich(e.what)),
  fact('If you stop it:', e.if_stopped),
  ...more);
