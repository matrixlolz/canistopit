import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

class Element {
  constructor() { this.hidden = false; this.disabled = false; this.textContent = ''; this.children = []; this.listeners = {}; }
  addEventListener(type, listener) { this.listeners[type] = listener; }
  append(...children) { for (const child of children) { if (typeof child === 'object') child.parent = this; this.children.push(child); } }
  get lastElementChild() { return this.children.at(-1); }
  replaceWith(node) { this.parent.children.splice(this.parent.children.indexOf(this), 1, node); node.parent = this.parent; }
}
const text = (node) => typeof node === 'string' ? node : [node.textContent, ...node.children.map(text)].join(' ');
const json = (name) => JSON.parse(readFileSync(new URL(`../dist/site/${name}.json`, import.meta.url), 'utf8'));

test('preview never generates steps for an unchecked draft and preserves valid preview and credit', async (t) => {
  const elements = Object.fromEntries(['entry', 'problems', 'ways', 'startup', 'by-hand', 'file', 'preview', 'load-status', 'retry-validation', 'continue'].map(id => [`#${id}`, new Element()]));
  const form = elements['#entry'];
  const preview = elements['#preview'];
  preview.append(new Element());
  const fields = {
    system: 'windows', name: 'Synthetic preview fixture', process: 'synthetic-preview-fixture.exe', service: 'Invalid service name', start: 'auto',
    what: 'A synthetic process used only in the test.', stop: 'depends', if_stopped: 'No real process is affected.', units: '', turn_off: '', turn_on: '', url: '', says: '', try_first: 'Pause it first.', folder: 'C:\\Windows\\System32',
    note: 'Synthetic fixture information.', by: 'fixture-user',
  };
  form.elements = Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, { value }]));
  const data = { '../entries.json': json('entries'), '../rules.json': json('rules') };
  const keys = ['document', 'location', 'fetch', 'FormData'];
  const globals = Object.fromEntries(keys.map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  t.after(() => { for (const key of keys) { if (globals[key]) Object.defineProperty(globalThis, key, globals[key]); else delete globalThis[key]; } });
  Object.assign(globalThis, {
    document: { querySelector: selector => elements[selector], querySelectorAll: () => [], createElement: () => new Element() },
    location: { hash: '' },
    fetch: async (url) => { assert.ok(Object.hasOwn(data, url)); return { ok: true, json: async () => data[url] }; },
    FormData: class { *[Symbol.iterator]() { for (const [key, field] of Object.entries(form.elements)) yield [key, field.value]; } },
  });
  const { showPreview } = await import('../dist/site/preview.js');
  const { draft } = await import('../dist/site/draft.js');
  // Before loading validation, the preview must remain a draft without instructions.
  showPreview(draft(fields), 'windows', false);
  assert.match(text(preview), /hidden until validation passes/);
  assert.doesNotMatch(text(preview), /Turn it off|Turn it back on|You can stop it/);
  await import('../dist/site/add.js');
  await new Promise(resolve => setImmediate(resolve));
  const set = (change) => { for (const [key, value] of Object.entries(change)) form.elements[key].value = value; form.listeners.input(); };
  const unchecked = () => {
    assert.equal(preview.hidden, false);
    assert.match(text(preview), /hidden until validation passes/);
    assert.doesNotMatch(text(preview), /Turn it off|Turn it back on|You can stop it/);
  };
  unchecked();
  set({ service: 'SyntheticPreviewFixture', url: 'https://learn.microsoft.com/en-us/windows/', says: 'This is a synthetic source description.' });
  assert.match(text(preview), /Draft preview only.*maintainer review/);
  assert.match(text(preview), /Before you start/);
  assert.match(text(preview), /Turn it off/);
  assert.match(text(preview), /Turn it back on/);
  assert.match(text(preview), /Try this first: +Pause it first\./);
  assert.match(text(preview), /Where the real one is: +C:\\Windows\\System32\./);
  assert.match(text(preview), /Written by @fixture-user/);
  set({ service: 'Invalid service name' });
  unchecked();
  set({ service: 'SyntheticPreviewFixture', process: 'lsass.exe' });
  unchecked();
  set({ process: 'synthetic-preview-fixture.exe', url: 'https://example.invalid/' });
  unchecked();
  set({ what: '' });
  assert.equal(preview.hidden, true);
});
