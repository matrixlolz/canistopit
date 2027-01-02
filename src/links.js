export const REPO = 'https://github.com/matrixlolz/canistopit';
export const SITE = 'https://matrixlolz.github.io/canistopit/';
/** For people who don't know the program, and would like someone else to write its entry. */
export const ASK = `${REPO}/issues/new?template=missing-process.yml`;

/**
 * The form for a new entry. The name goes after "#", so it stays in the browser. It is only a plain program name, with no path.
 * With a system, the form chooses that too, and it takes "svchost.exe (WSearch)" apart.
 */
export function newEntryUrl(name, system) {
  const [, program, service] = String(name).match(/^(svchost\.exe) \(([\w.-]{1,80})\)$/i) ?? [null, name];
  const plain = String(program).split(/[\\/]/).pop();
  const fits = /^[\w.+-]{1,60}$/.test(plain);
  if (system) return `add/#${new URLSearchParams({ system, ...(fits && { process: plain }), ...(service && { service }) })}`;
  return fits ? `add/#${encodeURIComponent(plain)}` : 'add/';
}
