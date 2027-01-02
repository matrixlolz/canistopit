import { check } from './check.js';
import { draft, githubUrl, toYaml } from './draft.js';
import { REPO } from './links.js';
import { showPreview } from './preview.js';

const form = document.querySelector('#entry');
const problems = document.querySelector('#problems');
const status = document.querySelector('#load-status');
const retry = document.querySelector('#retry-validation');
const submit = document.querySelector('#continue');
const LABEL = {
  name: 'What people call it', process: 'The name that the task manager shows', what: 'What it does', stop: 'Can people stop it?', if_stopped: 'What stops working without it', try_first: 'Something gentler to try first',
  sources: "The maker's own page, and what it says", service: 'Service name', start: 'Startup type', units: 'systemd units', folder: 'Folder where the file is', turn_off: 'How to turn it off', turn_on: 'How to turn it back on', note: 'Anything else', by: 'Your GitHub name', says: 'What that page says',
};
const FIRST = { sources: 'url' };

const today = new Date().toISOString().slice(0, 10);
let entries = null;
let rules = null;
let loading = false;
let pressed = false;

async function readJson(file) {
  const response = await fetch(file);
  if (!response.ok) throw new Error(`Could not load ${file}`);
  return response.json();
}

// Missing rules must not accidentally make a protected process look stoppable.
// The entries themselves were checked before they went online. Checking them again here would shut out
// people whose clock is behind, or whose browser still holds the rules from before an update.
function validData(catalog, nextRules) {
  const systems = ['windows', 'macos', 'linux'];
  const strings = (list) => Array.isArray(list) && list.every((v) => typeof v === 'string' && v.trim());
  return Array.isArray(catalog?.entries) && catalog.entries.length > 0 &&
    catalog.entries.every((e) => e && typeof e.id === 'string' && e.id && systems.includes(e.system)) &&
    strings(nextRules?.commands) && strings(nextRules?.sources?.not_these) && nextRules.sources.not_these.length > 0 &&
    systems.every((system) => strings(nextRules?.protected?.[system]) && nextRules.protected[system].length > 0 &&
      strings(nextRules?.sources?.[system]) && nextRules.sources[system].length > 0);
}

async function loadValidation() {
  if (loading) return;
  loading = true;
  entries = null;
  rules = null;
  submit.disabled = true;
  retry.hidden = true;
  status.textContent = 'Loading the entries and rules. You can fill this in while you wait.';
  try {
    const [catalog, nextRules] = await Promise.all(['../entries.json', '../rules.json'].map(readJson));
    if (!validData(catalog, nextRules)) throw new Error('The validation data is incomplete');
    entries = catalog.entries;
    rules = nextRules;
    update();
    status.textContent = 'Ready to check your entry.';
    submit.disabled = false;
  } catch {
    entries = null;
    rules = null;
    status.textContent = 'Could not load the entries and rules. Your answers are still here. Try loading again or use the contribution guide below.';
    retry.hidden = false;
  } finally {
    loading = false;
  }
}

const answers = () => Object.fromEntries(new FormData(form));

/** What is still wrong, in the words that the form uses, with the field to go to. */
function wrong(entry, system) {
  const mine = { ...entry, id: 'new', system };
  return check([...entries, mine], rules, today).filter((m) => m.startsWith('entries/new.yaml: ')).map((m) => {
    const text = m.slice('entries/new.yaml: '.length);
    const field = text.match(/"(\w+)"/)?.[1];
    if (text.endsWith('is missing')) return { field, text: `Still empty: ${LABEL[field] ?? field}` };
    if (text.startsWith('every source needs')) return { field: entry.sources[0].url ? 'says' : 'sources', text: `Still empty: ${entry.sources[0].url ? LABEL.says : "The maker's own page"}` };
    if (text.startsWith('"service" needs')) return { field: 'start', text: `Still empty: ${LABEL.start}` };
    if (text.startsWith('say how to turn it off')) return { field: system === 'windows' ? 'service' : system === 'linux' ? 'units' : 'turn_off', text: 'Say how to turn it off and back on' };
    if (text.includes('go together')) return { field: 'turn_on', text: 'Say how to turn it off and also how to turn it back on' };
    if (text.includes('is not in rules/sources.yaml')) return { field: 'url', text: `${text.split(' ')[0]} isn't on the list of official sites yet. If it is the maker's own site, press the button again and say so in your pull request. The check stays red until a maintainer adds the site`, soft: true };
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
  const list = entries ? wrong(entry, now.system) : [];
  if (pressed && entries) {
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
  if (loading || !entries) return;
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

// Install the handlers before either request. HTML also starts with a disabled
// submit button in case this module itself cannot load.
retry.addEventListener('click', loadValidation);

// "#spoolsv.exe" fills in one name. A starter issue fills in more: "#system=windows&name=…&issue=12".
const hash = location.hash.slice(1);
let given = new URLSearchParams();
try { given = new URLSearchParams(hash.includes('=') ? hash : { process: decodeURIComponent(hash) }); }
catch { /* Ignore a malformed legacy link. */ }
for (const field of ['system', 'name', 'process', 'service', 'url']) {
  const value = given.get(field);
  if (value && value.length <= 300 && (field !== 'process' || /^[\w.+-]{1,60}$/.test(value)) &&
      (field !== 'system' || ['windows', 'macos', 'linux'].includes(value))) form.elements[field].value = value;
}
const issue = given.get('issue');
if (/^\d{1,6}$/.test(issue ?? '')) {
  const note = document.querySelector('#issue');
  note.hidden = false;
  note.querySelector('a').href = `${REPO}/issues/${issue}`;
  note.querySelector('a').textContent = `issue #${issue}`;
}
update();
loadValidation();
