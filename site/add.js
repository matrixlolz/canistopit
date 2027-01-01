import { check } from './check.js';
import { draft, githubUrl, toYaml } from './draft.js';
import { REPO } from './links.js';
import { showPreview } from './preview.js';

const form = document.querySelector('#entry');
const problems = document.querySelector('#problems');
const LABEL = {
  name: 'What people call it', process: 'The name that the task manager shows', what: 'What it does', stop: 'Can people stop it?', if_stopped: 'What stops working without it',
  sources: "The maker's own page, and what it says", service: 'Service name', start: 'Startup type', units: 'systemd units', turn_off: 'How to turn it off', turn_on: 'How to turn it back on', note: 'Anything else', by: 'Your GitHub name', says: 'What that page says',
};
const FIRST = { sources: 'url' };

const [{ entries }, rules] = await Promise.all(['../entries.json', '../rules.json'].map(async (f) => (await fetch(f)).json()));
const today = new Date().toISOString().slice(0, 10);
let pressed = false;

const answers = () => Object.fromEntries(new FormData(form));

/** What is still wrong, in the words that the form uses, with the field to go to. */
function wrong(entry, system) {
  const mine = { ...entry, id: 'new', system };
  return check([...entries, mine], rules, today).filter((m) => m.startsWith('entries/new.yaml: ')).map((m) => {
    const text = m.slice('entries/new.yaml: '.length);
    const field = text.match(/"(\w+)"/)?.[1];
    if (text.endsWith('is missing')) return { field, text: `Still empty: ${LABEL[field] ?? field}` };
    if (text.startsWith('every source needs')) return { field: entry.sources[0].url ? 'says' : 'sources', text: `Still empty: ${entry.sources[0].url ? LABEL.says : "The maker's own page"}` };
    if (text.startsWith('say how to turn it off')) return { field: system === 'windows' ? 'service' : system === 'linux' ? 'units' : 'turn_off', text: 'Say how to turn it off and back on' };
    if (text.includes('go together')) return { field: 'turn_on', text: 'Say how to turn it off and also how to turn it back on' };
    if (text.includes('is not in rules/sources.yaml')) return { field: 'url', text: `${text.split(' ')[0]} isn't on the list of official sites yet. If it is the maker's own site, press the button again and add it to rules/sources.yaml in the same pull request`, soft: true };
    return { field, text: text.replace(/"(\w+)"/g, (all, k) => (LABEL[k] ? `“${LABEL[k]}”` : all)) };
  });
}

function update() {
  const now = answers();
  const stoppable = now.stop === 'yes' || now.stop === 'depends';
  document.querySelector('#ways').hidden = !stoppable;
  for (const part of document.querySelectorAll('[data-system]')) part.hidden = part.dataset.system !== now.system;
  document.querySelector('#startup').hidden = !(now.system === 'windows' && now.service);
  document.querySelector('#by-hand').hidden = Boolean((now.system === 'windows' && now.service) || (now.system === 'linux' && now.units));
  const entry = draft(now, today);
  document.querySelector('#file').textContent = toYaml(entry);
  const list = wrong(entry, now.system);
  if (pressed) {
    problems.replaceChildren(...(list.length ? [Object.assign(document.createElement('p'), { textContent: list.length === 1 ? 'One thing is left:' : `${list.length} things are left:` }), Object.assign(document.createElement('ul'), {})] : []));
    for (const { field, text } of list) {
      const target = form.elements[FIRST[field] ?? field];
      const item = document.createElement('li');
      if (target) {
        const to = target instanceof RadioNodeList ? target[0] : target;
        const link = Object.assign(document.createElement('button'), { type: 'button', className: 'plain', textContent: text });
        link.addEventListener('click', () => to.focus());
        item.append(link);
      } else item.append(text);
      problems.lastChild.append(item);
    }
  }
  showPreview(entry, now.system, Boolean(entries && list.length === 0));
  return { entry, list, system: now.system };
}

let warned = '';
form.addEventListener('input', update);
form.addEventListener('submit', (event) => {
  event.preventDefault();
  pressed = true;
  const { entry, list, system } = update();
  // A site that isn't listed yet is fine when it is the maker's own, so the second press goes on
  const onlySite = list.length > 0 && list.every((p) => p.soft);
  if (list.length && !(onlySite && warned === entry.sources[0].url)) {
    warned = onlySite ? entry.sources[0].url : '';
    problems.scrollIntoView({ block: 'center' });
    return;
  }
  window.open(githubUrl(system, entry), '_blank', 'noopener');
});

// "#spoolsv.exe" fills in one name. A starter issue fills in more: "#system=windows&name=…&issue=12".
const hash = location.hash.slice(1);
const given = new URLSearchParams(hash.includes('=') ? hash : { process: decodeURIComponent(hash) });
for (const field of ['system', 'name', 'process', 'service', 'url']) {
  const value = given.get(field);
  if (value && value.length <= 300 && (field !== 'process' || /^[\w.+-]{1,60}$/.test(value))) form.elements[field].value = value;
}
const issue = given.get('issue');
if (/^\d{1,6}$/.test(issue ?? '')) {
  const note = document.querySelector('#issue');
  note.hidden = false;
  note.querySelector('a').href = `${REPO}/issues/${issue}`;
  note.querySelector('a').textContent = `issue #${issue}`;
}
update();
