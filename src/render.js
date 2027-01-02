import { ASK, SITE, newEntryUrl } from './links.js';
import { shownAs } from './lookup.js';
import { steps } from './steps.js';
import { FAKE, LOOK, SYSTEM, VERDICT, notThere } from './words.js';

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
  if (e.folder) out.push(`  ${p('1', 'Where the real one is:')} ${e.folder.join(' or ')}. ${notThere(e.folder)}`, `  ${LOOK}`);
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

/** Programs that run from another folder than their entry says. Empty when there is nothing to say. */
export function renderElsewhere(found, color) {
  if (!found.length) return '';
  const out = ['', paint(color)('1', 'Not in the folder where the real one is')];
  for (const { name, path, folder } of found) out.push(`  ${clean(name)}`, `    Yours runs from:    ${clean(path)}`, `    The real one is in: ${clean(folder.join(' or '))}`);
  out.push('', "  This may be harmless. To find out, look at the file's Properties. If there is a Digital Signatures tab, it names who signed it.", '  Then scan the file with Windows Security.');
  return `${out.join('\n')}\n`;
}

/** Programs that Windows gave no folder for. */
export const renderUnread = (names) => (names.length
  ? `Couldn't check the folder of ${names.length === 1 ? clean(names[0]) : `${names.length} names, such as ${clean(names[0])}`}. Windows shows more to an administrator.` : '');

export function renderMissing(name, close, system) {
  const out = ['', `No entry for ${clean(name)} yet.`];
  if (close.length) out.push(`  Did you mean ${close.map(shownAs).join(', ')}?`);
  out.push(`  Know what it does? Add it with this form: ${SITE}${newEntryUrl(name, system)}`, `  Don't know it? Ask for it here: ${ASK}`);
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
