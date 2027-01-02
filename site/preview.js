// Shows a draft of the new page, without turning unchecked fields into instructions.
import { answer, el, fact, rich } from './answer.js';
import { steps } from './steps.js';
import { notThere } from './words.js';

const way = (title, list) => [el('h3', { textContent: title }), ...list.flatMap(({ run, why }) => (run
  ? [el('p', { className: 'why', textContent: why }), el('div', { className: 'step' }, el('code', { textContent: run }))]
  : el('p', {}, ...rich(why))))];

// The add form supplies its own validation result. Missing or invalid data
// must never allow generated commands, including before the rules have loaded.
export function showPreview(entry, system, valid) {
  const out = document.querySelector('#preview');
  if (!out) return;
  const e = { ...entry, system };
  const ready = e.name && e.what && e.stop;
  out.hidden = !ready;
  if (!ready) return;
  const s = valid && e.stop !== 'no' ? steps(e) : null;
  const notice = valid
    ? 'Draft preview only. The answer still needs maintainer review.'
    : 'Draft preview only. The answer and steps are hidden until validation passes.';
  out.lastElementChild.replaceWith(answer(valid ? e : { ...e, stop: undefined },
    el('p', { className: 'hint' }, notice),
    fact('Try this first:', e.try_first),
    fact('Good to know:', e.note),
    ...(s ? [
      s.where && el('p', { className: 'hint' }, s.where),
      ...(s.before ? way('Before you start', [s.before]) : []),
      ...way('Turn it off', s.off), ...way('Turn it back on', s.on),
    ] : []),
    e.folder && fact('Where the real one is:', `${e.folder.join(' or ')}. ${notThere(e.folder)}`),
    e.sources?.[0]?.says && el('p', { className: 'hint' }, `Source: ${e.sources[0].says}`),
    e.by && el('p', { className: 'hint' }, `Written by @${e.by[0]}.`)));
}
