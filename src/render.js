import { SITE, newEntryUrl } from './links.js';
import { shownAs } from './lookup.js';
import { steps } from './steps.js';
import { FAKE, SYSTEM, VERDICT } from './words.js';

const COLOR = { yes: '32', depends: '33', no: '36' };

// Process names come from the computer, so drop anything that could drive the terminal.
// eslint-disable-next-line no-control-regex
export const clean = (s) => String(s).replace(/[\x00-\x1f\x7f-\x9f]/g, '');
const paint = (on) => (code, s) => (on ? `\x1b[${code}m${s}\x1b[0m` : s);

export function renderEntry(e, color) {
  const p = paint(color);
  const out = ['', `${p('1', e.name)} ${p('2', `(${shownAs(e)}, ${SYSTEM[e.system]})`)}`, `  ${p(COLOR[e.stop], `${VERDICT[e.stop]}.`)}`, `  ${e.what}`, ''];
  out.push(`  ${p('1', 'If you stop it:')} ${e.if_stopped}`);
  if (e.process.length > 1) out.push(`  ${p('1', 'Covers:')} ${e.process.join(', ')}`);
  if (e.try_first) out.push(`  ${p('1', 'Try this first:')} ${e.try_first}`);
  if (e.note) out.push(`  ${p('1', 'Good to know:')} ${e.note}`);
  const s = steps(e);
  if (s) {
    const step = ({ run, why }) => (run ? [`  ${p('2', `# ${why}`)}`, `  ${p('36', run)}`] : [`  - ${why}`]);
    if (s.where) out.push('', `  ${s.where}`);
    if (s.before) out.push('', ...step(s.before));
    out.push('', `  ${p('1', 'Turn it off')}`, ...s.off.flatMap(step), '', `  ${p('1', 'Turn it back on')}`, ...s.on.flatMap(step));
  }
  out.push('', ...e.sources.map((src) => `  ${p('2', `Source: ${src.says} ${src.url}`)}`), `  ${p('2', `Checked ${e.checked}. ${FAKE}`)}`);
  return out.join('\n');
}

export function renderMissing(name, close) {
  const out = ['', `No entry for ${clean(name)} yet.`];
  if (close.length) out.push(`  Did you mean ${close.map(shownAs).join(', ')}?`);
  out.push(`  Know what it does? Add it with this form: ${SITE}${newEntryUrl(name)}`);
  return out.join('\n');
}

export function renderList(entries, color) {
  const p = paint(color);
  const width = Math.max(...entries.map((e) => e.name.length));
  return ['depends', 'yes', 'no'].flatMap((stop) => {
    const group = entries.filter((e) => e.stop === stop);
    return group.length ? ['', p('1', p(COLOR[stop], VERDICT[stop])), ...group.map((e) => `  ${e.name.padEnd(width)}  ${p('2', shownAs(e))}`)] : [];
  }).join('\n');
}
