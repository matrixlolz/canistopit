import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { notes } from '../scripts/release-notes.js';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

test('the changelog has text for the current version', () => assert.ok(notes(read('CHANGELOG.md'), JSON.parse(read('package.json')).version)));

test('release notes stop at the next version, and a similar number is not a match', () => {
  const log = '# Changelog\n\n## 0.1.10 (2027-02-01)\n\n- New.\n\n## 0.1.1 (2027-01-20)\n\n- Old.\n';
  assert.equal(notes(log, '0.1.10'), '- New.');
  assert.equal(notes(log, '0.1.1'), '- Old.');
  assert.equal(notes(log, '0.1'), '');
});
