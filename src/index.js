// What other programs get from `import ... from 'canistopit'`. It uses no Node APIs, so it also runs in browsers and bundlers.
import { entries } from '../dist/entries.js';
import { find } from './lookup.js';

export { entries };
export { steps } from './steps.js';

/**
 * Entries for a process or a service. The list is empty when there is none.
 * Without a system it looks in all three, because the same name can exist on more than one.
 */
export function lookup(name, { system } = {}) {
  if (system !== undefined && !['windows', 'macos', 'linux'].includes(system)) throw new TypeError(`system must be windows, macos or linux, not ${system}`);
  return find(name, system ? entries.filter((e) => e.system === system) : entries);
}
