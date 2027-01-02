import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

// Exercise the built page's actual module with a small DOM/fetch harness. Nothing
// opens a browser tab or reaches GitHub, and a request can be held or rejected.
class Element {
  constructor() { this.hidden = false; this.disabled = false; this.textContent = ''; this.children = []; this.listeners = {}; }
  addEventListener(type, listener) { this.listeners[type] = listener; }
  replaceChildren(...children) { this.children = children; }
  append(child) { this.children.push(child); }
  get lastChild() { return this.children.at(-1); }
  scrollIntoView() {}
  focus() {}
}

const read = (name) => readFileSync(new URL(`../dist/site/${name}`, import.meta.url), 'utf8');
const settle = () => new Promise((resolve) => setImmediate(resolve));

test('the add form waits for validation data, retries without losing answers, and checks before handoff', async (t) => {
  const html = read('add/index.html');
  assert.match(html, /<button\b[^>]*id="continue"[^>]*\bdisabled\b/);
  assert.match(html, /CONTRIBUTING\.md/);
  assert.match(html, /<select id="start" name="start">\s*<option value="" selected disabled>/, 'no startup type is chosen for people');
  const catalog = JSON.parse(read('entries.json'));
  const rules = JSON.parse(read('rules.json'));
  const elements = Object.fromEntries(['entry', 'problems', 'load-status', 'retry-validation', 'continue', 'ways', 'startup', 'by-hand', 'file', 'issue'].map((id) => [`#${id}`, new Element()]));
  const form = elements['#entry'];
  const issue = elements['#issue'];
  const issueLink = new Element();
  issue.hidden = true;
  issue.querySelector = () => issueLink;
  const submit = elements['#continue'];
  const retry = elements['#retry-validation'];
  const status = elements['#load-status'];
  submit.disabled = true;
  retry.hidden = true;
  form.elements = Object.fromEntries(['system', 'name', 'process', 'service', 'start', 'what', 'stop', 'if_stopped', 'units', 'turn_off', 'turn_on', 'url', 'says', 'note'].map((field) => [field, { value: '' }]));
  form.elements.system.value = 'windows';
  form.elements.start.value = 'auto';
  const requests = [];
  const handoffs = [];
  const globals = {};
  for (const key of ['document', 'location', 'window', 'fetch', 'FormData', 'RadioNodeList']) globals[key] = Object.getOwnPropertyDescriptor(globalThis, key);
  t.after(() => { for (const [key, descriptor] of Object.entries(globals)) { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key]; } });
  Object.assign(globalThis, {
    document: { querySelector: (selector) => elements[selector], querySelectorAll: () => [], createElement: () => new Element() },
    location: { hash: '#system=windows&name=Starter+fixture&process=synthetic-ui-test.exe&service=SyntheticService&url=https%3A%2F%2Flearn.microsoft.com%2Fen-us%2Fwindows%2F&issue=12' },
    window: { open: (...args) => handoffs.push(args) },
    fetch: (url) => new Promise((resolve, reject) => requests.push({ url, resolve, reject })),
    FormData: class { constructor(target) { this.target = target; } *[Symbol.iterator]() { for (const [key, field] of Object.entries(this.target.elements)) yield [key, field.value]; } },
    RadioNodeList: class {},
  });
  const send = () => {
    let prevented = false;
    form.listeners.submit({ preventDefault() { prevented = true; } });
    assert.ok(prevented, 'the native form submit must never run');
  };
  const json = (value, ok = true) => ({ ok, json: async () => value });
  function pull() {
    assert.equal(requests.length, 2);
    const jobs = Object.fromEntries(requests.splice(0).map((request) => [request.url, request]));
    return [jobs['../entries.json'], jobs['../rules.json']];
  }
  async function failed() {
    await settle();
    assert.ok(submit.disabled);
    assert.equal(retry.hidden, false);
    assert.match(status.textContent, /Could not load/);
    assert.equal(form.elements.name.value, 'Synthetic UI fixture');
    send();
    assert.equal(handoffs.length, 0);
  }
  function tryAgain() {
    const result = retry.listeners.click();
    assert.ok(submit.disabled);
    assert.ok(retry.hidden);
    send();
    assert.equal(handoffs.length, 0);
    return { result, jobs: pull() };
  }

  await import('../dist/site/add.js');
  assert.match(status.textContent, /Loading/);
  assert.ok(submit.disabled);
  assert.equal(form.elements.system.value, 'windows');
  assert.equal(form.elements.name.value, 'Starter fixture');
  assert.equal(form.elements.process.value, 'synthetic-ui-test.exe');
  assert.equal(form.elements.service.value, 'SyntheticService');
  assert.equal(form.elements.url.value, 'https://learn.microsoft.com/en-us/windows/');
  assert.equal(issue.hidden, false);
  assert.equal(issueLink.href, 'https://github.com/matrixlolz/canistopit/issues/12');
  assert.equal(issueLink.textContent, 'issue #12');
  form.elements.name.value = 'Synthetic UI fixture';
  form.listeners.input();
  assert.match(elements['#file'].textContent, /Synthetic UI fixture/);
  send();
  assert.equal(handoffs.length, 0);
  let [entriesJob, rulesJob] = pull();
  entriesJob.reject(new Error('synthetic network failure'));
  rulesJob.resolve(json(rules));
  await failed();

  let attempt = tryAgain();
  attempt.jobs[0].resolve(json(catalog, false)); // HTTP error despite parseable JSON
  attempt.jobs[1].resolve(json(rules));
  await attempt.result;
  await failed();

  attempt = tryAgain();
  attempt.jobs[0].resolve(json(catalog));
  attempt.jobs[1].resolve({ ok: true, json: async () => { throw new SyntaxError('synthetic HTML response'); } });
  await attempt.result;
  await failed();

  attempt = tryAgain();
  attempt.jobs[0].resolve(json({ entries: [] }));
  attempt.jobs[1].resolve(json(rules));
  await attempt.result;
  await failed();

  attempt = tryAgain();
  attempt.jobs[0].resolve(json(catalog));
  attempt.jobs[1].resolve(json({ ...rules, protected: {} }));
  await attempt.result;
  await failed();

  attempt = tryAgain();
  attempt.jobs[0].resolve(json(catalog));
  attempt.jobs[1].resolve(json(rules));
  await attempt.result;
  assert.equal(submit.disabled, false);
  assert.match(status.textContent, /Ready/);
  assert.equal(form.elements.name.value, 'Synthetic UI fixture');
  assert.equal(form.elements.service.value, 'SyntheticService');
  assert.equal(form.elements.url.value, 'https://learn.microsoft.com/en-us/windows/');
  send(); // incomplete contribution must not hand off
  assert.equal(handoffs.length, 0);
  const left = () => elements['#problems'].children.at(-1).children.map((item) => item.children[0].textContent);
  assert.ok(left().length > 0);
  Object.assign(form.elements.process, { value: 'synthetic-ui-test.exe' });
  Object.assign(form.elements.what, { value: 'Synthetic fixture for local validation.' });
  Object.assign(form.elements.stop, { value: 'no' });
  Object.assign(form.elements.if_stopped, { value: 'No actual process is changed.' });
  Object.assign(form.elements.url, { value: 'https://learn.microsoft.com/en-us/windows/' });
  Object.assign(form.elements.says, { value: 'Synthetic validation fixture only.' });
  Object.assign(form.elements.stop, { value: 'depends' });
  Object.assign(form.elements.start, { value: '' });
  send();
  assert.deepEqual(left(), ['Still empty: Startup type']);
  Object.assign(form.elements.stop, { value: 'no' });
  // A site that isn't listed yet takes a second press, and a maintainer adds it later
  Object.assign(form.elements.url, { value: 'https://support.example.com/help' });
  send();
  assert.match(left().join(), /^support\.example\.com isn't on the list of official sites yet\..* say so in your pull request/);
  assert.equal(handoffs.length, 0);
  send();
  assert.equal(handoffs.splice(0).length, 1);
  Object.assign(form.elements.url, { value: 'https://learn.microsoft.com/en-us/windows/' });
  form.listeners.input();
  send();
  assert.equal(handoffs.length, 1);
  const [url, target, features] = handoffs[0];
  const destination = new URL(url);
  assert.equal(destination.origin, 'https://github.com');
  assert.equal(destination.pathname, '/matrixlolz/canistopit/new/main/entries/windows');
  assert.equal(destination.searchParams.get('filename'), 'syntheticservice.yaml');
  assert.match(destination.searchParams.get('value'), /Synthetic UI fixture/);
  assert.equal(target, '_blank');
  assert.equal(features, 'noopener');

  // Separate initialization runs verify old process links, malformed legacy
  // links, and that an invalid structured system leaves the default selected.
  // The last two are a computer whose clock is a year behind, and rules that the
  // browser kept from before an entry with a new official site arrived.
  const RealDate = Date;
  t.after(() => { globalThis.Date = RealDate; });
  class LateDate extends RealDate { constructor(...args) { super(...(args.length ? args : [RealDate.now() - 365 * 24 * 60 * 60 * 1000])); } }
  const older = { ...rules, sources: { ...rules.sources, windows: rules.sources.windows.slice(0, 1) } };
  for (const [i, hash, process, clock = RealDate, known = rules] of [[1, '#spoolsv.exe', 'spoolsv.exe'], [2, '#%', ''], [3, '#system=ftp&process=ok.exe', 'ok.exe'], [4, '#late.exe', 'late.exe', LateDate], [5, '#old.exe', 'old.exe', RealDate, older]]) {
    globalThis.Date = clock;
    globalThis.location.hash = hash;
    form.elements.system.value = 'windows';
    form.elements.process.value = '';
    await import(`../dist/site/add.js?case=${i}`);
    assert.equal(form.elements.process.value, process);
    assert.equal(form.elements.system.value, 'windows');
    assert.equal(submit.disabled, true);
    send();
    assert.equal(handoffs.length, 1);
    const jobs = pull();
    jobs[0].resolve(json(catalog));
    jobs[1].resolve(json(known));
    await settle();
    assert.equal(submit.disabled, false, hash);
  }
});
