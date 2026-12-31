// Prints the changelog text for one version, and stops when the tag, package.json and CHANGELOG.md don't agree.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** The text under "## <version> (<day>)", up to the next version. */
export function notes(changelog, version) {
  const part = changelog.split(/^## /m).find((p) => p.startsWith(`${version} (`));
  return part?.slice(part.indexOf('\n')).trim() ?? '';
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
  const tag = process.argv[2] ?? '';
  const { version } = JSON.parse(read('package.json'));
  const text = notes(read('CHANGELOG.md'), version);
  if (tag !== `v${version}`) throw new Error(`The tag is "${tag}", but package.json says ${version}.`);
  if (!text) throw new Error(`CHANGELOG.md has no text for ${version}.`);
  console.log(text);
}
