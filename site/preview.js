// Shows how the page for a new entry will look, while people fill in the form.
import { answer, el, fact, rich } from './answer.js';
import { draft } from './draft.js';
import { steps } from './steps.js';

const form = document.querySelector('#entry');
const out = document.querySelector('#preview');

const way = (title, list) => [el('h3', { textContent: title }), ...list.map(({ run, why }) => (run ? el('p', {}, `${why}: `, el('code', { textContent: run })) : el('p', {}, ...rich(why))))];

function show() {
  const answers = Object.fromEntries(new FormData(form));
  const e = { ...draft(answers), system: answers.system };
  const ready = e.name && e.what && e.stop;
  out.hidden = !ready;
  if (!ready) return;
  const s = e.stop !== 'no' && (e.service || e.units || (e.turn_off && e.turn_on)) ? steps(e) : null;
  out.lastElementChild.replaceWith(answer(e,
    fact('Good to know:', e.note),
    ...(s ? [...way('Turn it off', s.off), ...way('Turn it back on', s.on)] : []),
    e.sources?.[0].says && el('p', { className: 'hint' }, `Source: ${e.sources[0].says}`),
    e.by && el('p', { className: 'hint' }, `Written by @${e.by[0]}.`)));
}

form.addEventListener('input', show);
show();
