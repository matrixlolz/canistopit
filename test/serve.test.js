import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { request } from 'node:http';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

// fetch tidies up "..", so this asks for the address as it is written
const get = (port, path) => new Promise((done, fail) => {
  request({ host: '127.0.0.1', port, path }, (reply) => {
    let body = '';
    reply.setEncoding('utf8').on('data', (d) => { body += d; }).on('end', () => done({ status: reply.statusCode, type: reply.headers['content-type'], body }));
  }).on('error', fail).end();
});

test('npm start shows the website, and nothing outside it', async () => {
  const server = spawn(process.execPath, [fileURLToPath(new URL('../scripts/serve.js', import.meta.url))], { env: { ...process.env, PORT: '0' }, stdio: ['ignore', 'pipe', 'inherit'] });
  try {
    const [line] = await server.stdout.setEncoding('utf8').take(1).toArray();
    const { port } = new URL(line.trim());
    assert.match((await get(port, '/app.js')).type, /^text\/javascript/);
    assert.equal((await get(port, '/nothing.js')).status, 404);
    for (const path of ['/../entries.js', '/%2e%2e%2fentries.js', '/..%5centries.js']) assert.equal((await get(port, path)).status, 404, path);
  } finally {
    server.kill();
  }
});
