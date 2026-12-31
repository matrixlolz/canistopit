export const REPO = 'https://github.com/matrixlolz/canistopit';
export const SITE = 'https://matrixlolz.github.io/canistopit/';

/** The form for a new entry. The name goes after "#", so it stays in the browser. It is only a plain program name, with no path. */
export function newEntryUrl(name) {
  const plain = String(name).split(/[\\/]/).pop();
  return /^[\w.+-]{1,60}$/.test(plain) ? `add/#${encodeURIComponent(plain)}` : 'add/';
}
