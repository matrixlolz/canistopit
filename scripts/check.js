// Checks every entry against the rules in src/check.js and rules/
import { pathToFileURL } from 'node:url';
import { check } from '../src/check.js';
import { load, loadRules } from './load.js';

/** Loads the entries, or explains what is wrong with them and stops. */
export function loadChecked() {
  const { entries, errors } = load();
  const all = [...errors, ...check(entries, loadRules())];
  if (all.length) {
    console.error(`${all.join('\n')}\n\n${all.length} problem(s). CONTRIBUTING.md describes the format.`);
    // On GitHub, shows each problem on the file itself in the pull request
    if (process.env.GITHUB_ACTIONS && process.platform === 'linux') {
      const safe = (text) => text.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
      for (const m of all) console.log(`::error file=${safe(m.split(': ')[0]).replace(/[,:]/g, '')}::${safe(m)}`);
    }
    process.exit(1);
  }
  return entries;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) console.log(`${loadChecked().length} entries OK.`);
