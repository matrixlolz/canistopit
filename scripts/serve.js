// Shows the website on your own computer, for people who work on it: npm start
// It builds again whenever you load a page, so reload to see your change.
import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = fileURLToPath(new URL('../dist/site', import.meta.url));
const BUILD = fileURLToPath(new URL('build.js', import.meta.url));
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.txt': 'text/plain', '.xml': 'application/xml', '.png': 'image/png' };

createServer(async (request, response) => {
  const send = (status, type, body) => response.writeHead(status, { 'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-store' }).end(body);
  let path;
  try { path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname); } catch { return send(400, 'text/plain', 'Bad address'); }
  const file = join(SITE, path.endsWith('/') ? `${path}index.html` : path);
  if (!file.startsWith(SITE + sep)) return send(404, 'text/plain', 'No such page');
  if (path.endsWith('/')) {
    const { status, stderr } = spawnSync(process.execPath, [BUILD], { encoding: 'utf8' });
    if (status) return send(500, 'text/plain', stderr);
  }
  try { send(200, TYPE[extname(file)] ?? 'application/octet-stream', await readFile(file)); } catch { send(404, 'text/plain', 'No such page'); }
}).listen(Number(process.env.PORT ?? 8080), '127.0.0.1', function () {
  console.log(`http://localhost:${this.address().port}/`);
});
