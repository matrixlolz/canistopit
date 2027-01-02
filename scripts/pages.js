// Writes one static page per entry, so that a search for "can I stop SearchIndexer.exe" can land on the answer.
import { REPO, SITE } from '../src/links.js';
import { isHosted, shownAs } from '../src/lookup.js';
import { steps } from '../src/steps.js';
import { FAKE, LOOK, SYSTEM, VERDICT, notThere } from '../src/words.js';

export const esc = (s) => String(s).replace(/[&<>"'`]/g, (c) => `&#${c.charCodeAt(0)};`);
// Text between backticks becomes <code>
const rich = (s) => s.split('`').map((part, i) => (i % 2 ? `<code>${esc(part)}</code>` : esc(part))).join('');

// What a chat or a social site shows when someone shares the page
const share = (title, text, path) => Object.entries({ title, description: text, type: 'website', url: `${SITE}${path}`, image: `${SITE}card.png` })
  .map(([k, v]) => `<meta property="og:${k}" content="${esc(v)}">`).concat('<meta name="twitter:card" content="summary_large_image">').join('\n');

const link = (e, up) => `<li><a href="${up}${e.id}/"><span class="dot ${e.stop}" role="img" aria-label="${esc(VERDICT[e.stop])}"></span>${esc(e.name)} <span class="proc">${esc(shownAs(e))}</span></a></li>`;

function block(title, list) {
  return `  <h2>${title}</h2>\n${list.map(({ run, why }) => (run
    ? `  <p class="why">${esc(why)}</p>\n  <div class="step"><code>${esc(run)}</code></div>`
    : `  <p>${rich(why)}</p>`)).join('\n')}\n`;
}

const real = (folder) => `  <h2>Is it the real one?</h2>
  <p><strong>Where the real one is:</strong> ${folder.map((f) => `<code>${esc(f)}</code>`).join(' or ')}. ${esc(notThere(folder))}</p>
  <p class="hint">${esc(LOOK)}</p>
`;

// Many answers rest on the list that Microsoft wrote for this edition of Windows
const IOT = /\/iot-enterprise\//;

function page(e, entries) {
  const heading = `Can I stop ${shownAs(e)}?`;
  const short = `${VERDICT[e.stop]}. ${e.what}`.replaceAll('`', '');
  const s = steps(e);
  const others = e.id === 'windows/service-host' ? entries.filter(isHosted) : [];
  const fact = (label, text) => (text ? `  <p><strong>${label}</strong> ${rich(text)}</p>\n` : '');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(heading)} ${esc(e.name)} on ${SYSTEM[e.system]}</title>
<meta name="description" content="${esc(short)}">
<link rel="canonical" href="${SITE}${e.id}/">
${share(heading, short, `${e.id}/`)}
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Ccircle cx='8' cy='8' r='8' fill='%231f4fa8'/%3E%3Crect x='5' y='5' width='6' height='6' rx='1' fill='white'/%3E%3C/svg%3E">
<link rel="stylesheet" href="../../style.css">
</head>
<body>
<header>
  <a class="name" href="../../">canistopit</a>
  <nav><a href="../../check/">Check your computer</a> <a href="../../tasks/">Open tasks</a> <a href="../../add/">Add a process</a> <a href="${REPO}">GitHub</a></nav>
</header>
<main>
  <p class="where">${esc(e.name)} on ${SYSTEM[e.system]}</p>
  <h1>Can I stop <span class="cmd">${esc(shownAs(e))}</span>?</h1>
  <p class="verdict ${e.stop}">${esc(VERDICT[e.stop])}</p>
  <p>${rich(e.what)}</p>
${e.process.length > 1 ? `  <p class="hint">This answer covers ${e.process.map((x) => `<code>${esc(x)}</code>`).join(', ')}.</p>\n` : ''}${fact('If you stop it:', e.if_stopped)}${fact('Try this first:', e.try_first)}${fact('Good to know:', e.note)}${s ? `${s.where ? `  <p class="hint">${esc(s.where)}</p>\n` : ''}${s.before ? block('Before you start', [s.before]) : ''}${block('Turn it off', s.off)}${block('Turn it back on', s.on)}` : ''}${others.length ? `  <h2>Services that can run inside it</h2>\n  <ul class="links">${others.map((o) => link(o, '../../')).join('')}</ul>\n` : ''}${e.folder ? real(e.folder) : ''}  <h2>Where this comes from</h2>
  <ul class="sources">${e.sources.map((src) => `<li><a href="${esc(src.url)}">${esc(src.says)}</a></li>`).join('')}</ul>
${e.stop !== 'no' && e.sources.some((src) => IOT.test(src.url)) ? '  <p class="hint">Microsoft wrote its list for Windows IoT Enterprise for devices that do one job. On your own computer, go by what you would lose.</p>\n' : ''}  <p class="hint">Checked ${esc(e.checked)}. ${esc(FAKE)} <a href="${REPO}/issues/new/choose">Report a wrong answer</a> or <a href="${REPO}/edit/main/entries/${e.id}.yaml">improve it</a>.</p>
${e.by ? `  <p class="hint">Written by ${e.by.map((name) => `<a href="https://github.com/${esc(name)}">@${esc(name)}</a>`).join(', ')}.</p>\n` : ''}  <p class="hint">Volunteers write these answers. <a href="../../tasks/">Write one yourself</a>, with no code.</p>
  <p><a href="../../">Look up another process</a> or <a href="../../check/">check your whole computer</a>.</p>
</main>
</body>
</html>
`;
}

/** Every page, with the day its answer was last checked, for search engines. */
function sitemap(entries) {
  const url = (path, day) => `<url><loc>${esc(`${SITE}${path}`)}</loc>${day ? `<lastmod>${day}</lastmod>` : ''}</url>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[url(''), url('check/'), url('add/'), url('tasks/'), ...entries.map((e) => url(`${e.id}/`, e.checked))].join('\n')}
</urlset>
`;
}

/** Returns [path, contents] for every generated file. `index` is site/index.html. */
export function pages(entries, index) {
  const list = Object.entries(SYSTEM).map(([id, title]) => `<h3>${title}</h3>\n<ul class="links">${entries.filter((e) => e.system === id).sort((a, b) => a.name.localeCompare(b.name)).map((e) => link(e, '')).join('')}</ul>`).join('\n');
  if (!index.includes('<!-- list -->')) throw new Error('site/index.html has lost its <!-- list --> line');
  return [
    ['index.html', index.replace('<!-- list -->', () => list)],
    ['sitemap.xml', sitemap(entries)],
    ...entries.map((e) => [`${e.id}/index.html`, page(e, entries)]),
  ];
}
