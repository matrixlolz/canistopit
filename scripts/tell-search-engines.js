// Tells search engines which pages are new or changed, so that people who search for a process find its answer sooner.
// It uses IndexNow, which Bing and others read: https://www.indexnow.org/documentation. .github/workflows/site.yml runs it.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SITE } from '../src/links.js';

/** Not a secret. The file with the same name in site/ shows that whoever sends the list also runs the website. */
export const KEY = '9b6a906291bf3374f3321b642a7f5d65';

/** The pages to tell about. `before` holds the website's entries from before this update, or null to tell about every page. */
export function changed(before, after) {
  if (!before) return [SITE, `${SITE}check/`, `${SITE}add/`, `${SITE}tasks/`, ...after.map((e) => `${SITE}${e.id}/`)];
  const old = new Map(before.map((e) => [e.id, JSON.stringify(e)]));
  const ids = after.filter((e) => old.get(e.id) !== JSON.stringify(e)).map((e) => e.id);
  const gone = before.filter((e) => !after.some((now) => now.id === e.id)).map((e) => e.id);
  const pages = [...ids, ...gone].map((id) => `${SITE}${id}/`);
  return pages.length ? [SITE, ...pages] : [];
}

const read = (file) => JSON.parse(readFileSync(file, 'utf8')).entries;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , file] = process.argv;
  const everything = process.env.GITHUB_EVENT_NAME === 'workflow_dispatch'; // someone started it by hand
  const after = read(fileURLToPath(new URL('../dist/entries.json', import.meta.url)));
  const urlList = everything ? changed(null, after) : existsSync(file) ? changed(read(file), after) : [];
  if (!urlList.length) console.log('No page changed.');
  else {
    const reply = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: new URL(SITE).host, key: KEY, keyLocation: `${SITE}${KEY}.txt`, urlList }),
    }).catch((e) => ({ status: 0, text: () => e.message }));
    // The website is already up, so a search engine that doesn't answer is no reason to fail
    console.log(`${[200, 202].includes(reply.status) ? '' : '::warning::'}${urlList.length} page(s) sent, and the answer was ${reply.status} ${await reply.text()}`);
  }
}
