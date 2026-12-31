export const REPO = 'https://github.com/matrixlolz/canistopit';

/** Opens GitHub's editor with a new entry. It carries only a plain program name, and no path or user name. */
export function newEntryUrl(name, system = 'windows') {
  const plain = String(name).split(/[\\/]/).pop();
  const safe = /^[\w.+-]{1,60}$/.test(plain) ? plain : 'program.exe';
  const value = `name: What people call it
process: [${safe}]
what: One sentence on what it does.
stop: no # yes, depends or no
if_stopped: What stops working without it.
sources:
  - url: https://the-makers-own-page
    says: What that page states, in your own words.
checked: ${new Date().toISOString().slice(0, 10)}
`;
  const file = `entries/${system}/${safe.replace(/\.exe$/i, '').toLowerCase()}.yaml`;
  return `${REPO}/new/main?${new URLSearchParams({ filename: file, value })}`;
}
