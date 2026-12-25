import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const SCHEME = ['http', 'https'].map((s) => `${s}://`);

function walk(path, out = []) {
  if (statSync(path).isDirectory()) {
    for (const name of readdirSync(path)) if (name !== 'node_modules') walk(join(path, name), out);
  } else {
    out.push(path);
  }
  return out;
}

const checked = [
  ...walk(join(root, 'src')), ...walk(join(root, 'test')),
  ...walk(join(root, 'server')).filter((f) => !f.endsWith('package-lock.json')),
  ...readdirSync(root).filter((name) => name.endsWith('.html')).map((name) => join(root, name)),
];

test('every file in src, test, server and every root page is under 200 lines', () => {
  for (const f of checked) {
    const lines = readFileSync(f, 'utf8').split('\n').length;
    assert.ok(lines < 200, `${f} has ${lines} lines`);
  }
});

test('src/core and src/fx stay pure: no window, document, Math.random or Date.now', () => {
  const banned = [/\bwindow\b/, /\bdocument\b/, /Math\.random/, /Date\.now/];
  for (const dir of ['core', 'fx']) {
    for (const f of walk(join(root, 'src', dir))) {
      const text = readFileSync(f, 'utf8');
      for (const re of banned) assert.ok(!re.test(text), `${f} matches ${re}`);
    }
  }
});

// index.html may name its own public address in metadata the browser never fetches: name/property
// <meta> tags, rel="canonical" and the JSON-LD block. The one link to the author's site is also inert:
// the browser follows it only when a visitor clicks. Any other external URL would be a request.
const INERT = [
  /<meta (?:name|property)="[^"]*" content="[^"]*">/g,
  /<link rel="canonical" href="[^"]*">/g,
  /<a href="https:\/\/cocode\.dk\/">/g,
  /<script type="application\/ld\+json">[\s\S]*?<\/script>/g,
];

test('index.html, pad.html and src contain no external URLs', () => {
  const files = [...walk(join(root, 'src')), join(root, 'index.html'), join(root, 'pad.html')];
  for (const f of files) {
    let text = readFileSync(f, 'utf8');
    if (f.endsWith('index.html')) for (const re of INERT) text = text.replace(re, '');
    for (const s of SCHEME) assert.ok(!text.includes(s), `${f} contains ${s}`);
  }
});

test('index.html carries 150 to 300 words of static text and links to cocode.dk', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const about = html.match(/<main class="about">([\s\S]*?)<\/main>/)?.[1] ?? '';
  const words = about.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
  assert.ok(words >= 150 && words <= 300, `${words} words in the about section`);
  assert.ok(about.includes('<a href="https://cocode.dk/">'), 'the about section links to cocode.dk');
});

const party = readFileSync(join(root, 'party.html'), 'utf8');

test('party.html is kept out of search engines', () => {
  assert.match(party, /<meta name="robots" content="noindex">/);
});

test('party.html contains no external URLs', () => {
  for (const s of SCHEME) assert.ok(!party.includes(s), `party.html contains ${s}`);
});
