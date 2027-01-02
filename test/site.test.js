import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (name) => readFileSync(new URL(`../dist/site/${name}`, import.meta.url), 'utf8');

test('the page that reads your list asks for the entries and for nothing else', () => {
  // The page's own file, and every file that it loads
  const files = ['computer.js'];
  for (const file of files) for (const [, next] of read(file).matchAll(/^(?:import|export) .*?from '\.\/(.+?)';$/gm)) if (!files.includes(next)) files.push(next);
  assert.ok(files.includes('parse.js') && files.includes('lookup.js'));
  const code = files.map(read).join('\n');
  assert.deepEqual(code.match(/\bfetch\b.*/g), ["fetch('../entries.json');"]);
  assert.doesNotMatch(code, /\b(XMLHttpRequest|WebSocket|EventSource|sendBeacon|localStorage|sessionStorage|indexedDB|caches|cookie|pushState|replaceState|postMessage|Worker)\b|\blocation(\.\w| *=)|\bimport\(|\bnew Image\b|\.src\b/);
  const page = read('check/index.html');
  assert.deepEqual([...page.matchAll(/<script\b[^>]*>/g)].map(String), ['<script type="module" src="../computer.js">']);
  assert.match(page, /http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self'; img-src data:; connect-src 'self'; form-action 'none'; base-uri 'none'"/);
  assert.match(page, /Your list stays in your browser\. Nothing is sent\./);
  assert.match(page, /<noscript>/);
});

class Element {
  constructor(tag) { this.tag = tag; this.textContent = ''; this.children = []; this.listeners = {}; this.attributes = {}; }
  addEventListener(type, listener) { this.listeners[type] = listener; }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; }
  setAttribute(name, value) { this.attributes[name] = value; }
}
const all = (node, tag) => (typeof node === 'string' ? [] : [...(node.tag === tag ? [node] : []), ...node.children.flatMap((c) => all(c, tag))]);
const text = (node) => (typeof node === 'string' ? node : node.textContent + node.children.map(text).join(''));
/** Puts these in place of what a browser has, until the test ends. */
function pretend(t, globals) {
  for (const [key, value] of Object.entries(globals)) {
    const was = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true });
    t.after(() => { if (was) Object.defineProperty(globalThis, key, was); else delete globalThis[key]; });
  }
}

test('the front page shows answers, and a name without one leads to the form for this system and to a place to ask', async (t) => {
  const part = { '#q': Object.assign(new Element(), { value: 'spoolsv.exe' }), '#out': new Element(), form: new Element() };
  pretend(t, {
    document: { querySelector: (id) => part[id], createElement: (tag) => new Element(tag) },
    navigator: { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15' },
    fetch: async () => ({ json: async () => JSON.parse(read('entries.json')) }),
  });
  await import('../dist/site/app.js');
  assert.match(text(part['#out']), /Print Spooler on Windows/);
  part['#q'].value = 'spoolsvv';
  part['#q'].listeners.input();
  assert.equal(all(part['#out'], 'span')[0].attributes['aria-label'], "You can stop it if you don't use it");
  assert.deepEqual(all(part['#out'], 'a').map((a) => a.href), ['windows/print-spooler/', 'add/#system=macos&process=spoolsvv', 'https://github.com/matrixlolz/canistopit/issues/new?template=missing-process.yml']);
  const { thisSystem } = await import('../dist/site/answer.js');
  assert.equal(thisSystem('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'), 'windows');
  assert.equal(thisSystem('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36'), 'linux');
  assert.equal(thisSystem('Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36'), 'windows');
});

const file = (body, size = body.length) => ({ size, arrayBuffer: async () => new Uint8Array(body).buffer });

test('a pasted list is sorted into what you can turn off, what to leave and what has no entry', async (t) => {
  const part = { summary: new Element(), out: new Element(), list: Object.assign(new Element(), { value: '' }), file: new Element() };
  const radios = ['windows', 'macos', 'linux'].map((value) => Object.assign(new Element(), { value, checked: value === 'windows' }));
  const how = radios.map(({ value }) => Object.assign(new Element(), { dataset: { system: value } }));
  const page = new Element();
  const asked = [];
  pretend(t, {
    document: { querySelector: (id) => part[id.slice(1)], querySelectorAll: (which) => (which === '[data-system]' ? how : radios), createElement: (tag) => new Element(tag), addEventListener: (type, listener) => page.addEventListener(type, listener) },
    navigator: { userAgent: 'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0' },
    fetch: async (url) => { asked.push(url); return { ok: true, json: async () => JSON.parse(read('entries.json')) }; },
  });
  const choose = (system) => { for (const r of radios) r.checked = r.value === system; radios[0].listeners.change(); };
  const paste = (value) => { part.list.value = value; part.list.listeners.input(); };

  await import('../dist/site/computer.js');
  assert.deepEqual(asked, ['../entries.json']);
  assert.equal(radios.find((r) => r.checked).value, 'linux', 'the browser says which system it is on');
  assert.deepEqual(how.map((h) => h.hidden), [true, true, false]);

  choose('windows');
  assert.deepEqual(how.map((h) => h.hidden), [false, true, true]);
  paste('"spoolsv.exe","1","Spooler"\r\n"svchost.exe","2","SysMain"\r\n"svchost.exe","3","Example"\r\n"Tool.exe","4","N/A"\r\n"explorer.exe","5","N/A"');
  assert.match(part.summary.textContent, /^You can turn off 1 of these if you don't use it\. \d+ should keep running\. 2 have no entry yet\.$/);
  const [title, off, keep, unknown] = part.out.children;
  assert.equal(title.textContent, "You can turn these off if you don't use them");
  assert.match(text(off), /Print Spooler spoolsv\.exeIf you stop it: You can't print/);
  assert.equal(all(off, 'a')[0].href, '../windows/print-spooler/');
  assert.equal(all(off, 'span')[0].attributes['aria-label'], "You can stop it if you don't use it");
  assert.match(text(keep), /Leave these running \(\d\).*SysMain/);
  assert.match(text(unknown), /No entry yet \(2\)/);
  assert.deepEqual(all(unknown, 'ul').flatMap((ul) => all(ul, 'a')).map((a) => a.href), ['../add/#system=windows&process=svchost.exe&service=Example', '../add/#system=windows&process=Tool.exe']);

  paste(Array.from({ length: 11 }, (_, i) => `tool-${i}.exe`).join('\n'));
  assert.match(part.summary.textContent, /None of these 11 names has an entry yet\. Is the right system chosen/);
  assert.equal(all(part.out, 'details')[0].open, false, 'a long list starts closed');
  paste(' \n');
  assert.equal(part.summary.textContent, '');
  assert.deepEqual(part.out.children, []);

  const give = async (given) => {
    let stopped = false;
    page.listeners.drop({ preventDefault() { stopped = true; }, dataTransfer: { types: ['Files'], files: [given] } });
    assert.ok(stopped, 'the browser must not open the file');
    await new Promise((resolve) => setImmediate(resolve));
  };
  await give(file(Buffer.from('\uFEFF"spoolsv.exe","1","Spooler"', 'utf16le')));
  assert.match(part.summary.textContent, /^You can turn off 1/);
  await give(file(Buffer.from(''), 6_000_000));
  assert.match(part.summary.textContent, /empty, or too large/);
  assert.deepEqual(asked, ['../entries.json']);
});
