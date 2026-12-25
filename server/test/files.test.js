import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { startServer } from '../index.js';
import { qrSvg } from '../qr.js';

// a stand-in repository: party.html and pad.html belong to other parts of the build
const FIXTURE = [
  'pad.html', 'party.html', 'index.html', 'favicon.svg', 'llms.txt', 'src/ui/a.js', 'src/ui/a.css',
  'CLAUDE.md', 'dev.html', '.git/config', 'server/index.js',
];
let root;
let server;

before(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'barrage-site-'));
  for (const name of FIXTURE) {
    await mkdir(path.dirname(path.join(root, name)), { recursive: true });
    await writeFile(path.join(root, name), `this is ${name}`);
  }
  server = await startServer({ port: 0, root });
});

after(async () => {
  await server.close();
  await rm(root, { recursive: true });
});

/** A GET that sends the path as written: fetch() would normalise `..` away. */
function get(pathname) {
  return new Promise((resolve, reject) => {
    http.get(server.url, { path: pathname }, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, type: res.headers['content-type'], body }));
    }).on('error', reject);
  });
}

const SERVED = {
  '/': ['pad.html', 'text/html'],
  '/pad.html': ['pad.html', 'text/html'],
  '/party': ['party.html', 'text/html'],
  '/party.html': ['party.html', 'text/html'],
  '/index.html': ['index.html', 'text/html'],
  '/favicon.svg': ['favicon.svg', 'image/svg+xml'],
  '/llms.txt': ['llms.txt', 'text/plain'],
  '/src/ui/a.js': ['src/ui/a.js', 'text/javascript'],
  '/src/ui/a.css?v=1': ['src/ui/a.css', 'text/css'],
};
for (const [url, [file, type]] of Object.entries(SERVED)) {
  test(`${url} serves ${file}`, async () => {
    const res = await get(url);
    assert.equal(res.status, 200);
    assert.equal(res.body, `this is ${file}`);
    assert.ok(res.type.startsWith(type), res.type);
  });
}

const REFUSED = [
  '/CLAUDE.md', '/dev.html', '/.git/config', '/server/index.js', '/../server/index.js',
  '/src/../server/index.js', '/src/%2e%2e%2fserver/index.js', '/src/..%2f..%2fetc/passwd',
  '/src/', '/src/ui', '/src/none.js', '/src/%zz', '/toString',
];
for (const url of REFUSED) {
  test(`${url} is not found`, async () => {
    assert.equal((await get(url)).status, 404);
  });
}

test('/qr.svg is a QR code of the join address', async () => {
  const res = await get('/qr.svg');
  assert.equal(res.type, 'image/svg+xml');
  assert.equal(res.body, await qrSvg(server.base));
});
