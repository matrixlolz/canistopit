import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { SYSTEM } from '../src/words.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (path) => parse(readFileSync(join(ROOT, path), 'utf8'));

export const loadRules = () => ({
  protected: read('rules/protected.yaml'),
  sources: read('rules/sources.yaml'),
  commands: read('rules/commands.yaml'),
});

/** Reads every entry. A file that can't be read becomes an error, so that one typo doesn't hide the others. */
export function load(dir = join(ROOT, 'entries')) {
  const entries = [];
  const errors = [];
  for (const system of readdirSync(dir).sort()) {
    if (!SYSTEM[system]) { errors.push(`entries/${system}: use the folder windows, macos or linux`); continue; }
    for (const file of existsSync(join(dir, system)) ? readdirSync(join(dir, system)).sort() : []) {
      const shown = `entries/${system}/${file}`;
      if (!/^[a-z0-9][a-z0-9._-]*\.yaml$/.test(file)) { errors.push(`${shown}: use a lower-case file name that ends in .yaml`); continue; }
      try {
        const doc = parse(readFileSync(join(dir, system, file), 'utf8'));
        if (!doc || typeof doc !== 'object' || Array.isArray(doc)) throw new Error('the file is empty or is a list');
        entries.push({ ...doc, id: `${system}/${file.slice(0, -5)}`, system });
      } catch (e) {
        errors.push(`${shown}: ${/^Nested mappings/.test(e.message) ? 'Put quotes around text that has a colon in it. ' : ''}${e.message}`);
      }
    }
  }
  return { entries, errors };
}
