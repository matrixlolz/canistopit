// Checks every entry against the rules in src/check.js and rules/
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { check } from '../src/check.js';
import { load, loadRules } from './load.js';

/** Text for a message that GitHub shows outside the log. Such a message is one line, so it writes the ends of lines its own way. */
export const safe = (text) => text.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');

/** Loads the entries, or explains what is wrong with them and stops. */
export function loadChecked() {
  const { entries, errors } = load();
  const all = [...errors, ...check(entries, loadRules())];
  if (all.length) {
    console.error(`${all.join('\n')}\n\n${all.length} problem(s). CONTRIBUTING.md describes the format.`);
    // On GitHub, shows each problem on the file itself in the pull request
    if (process.env.GITHUB_ACTIONS && process.platform === 'linux') {
      for (const m of all) console.log(`::error file=${safe(m.split(': ')[0]).replace(/[,:]/g, '')}::${safe(m)}`);
    }
    process.exit(1);
  }
  return entries;
}

// Node resolves symlinks when loading a module, but argv[1] may still contain
// the symlinked path (for example macOS's /var -> /private/var).
function isMain() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    // An inline program can import this module with a non-file argument.
    return false;
  }
}

if (isMain()) console.log(`${loadChecked().length} entries OK.`);
