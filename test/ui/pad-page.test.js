// pad.html as a file, and the answers the try-out mode gives in place of a big screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { carried } from '../../src/ui/pad/weapon-row.js';
import { answer } from '../../src/ui/pad/tryout.js';

const html = readFileSync(new URL('../../pad.html', import.meta.url), 'utf8');
const YOU = { weapon: 'airstrike', stock: { airstrike: 1, dynamite: 0 }, locked: false };

test('pad.html is kept out of search engines', () => {
  assert.match(html, /<meta name="robots" content="noindex">/);
});

test('pad.html loads nothing from another host and stays under 200 lines', () => {
  assert.doesNotMatch(html, /https?:/);
  assert.ok(html.split('\n').length < 200);
});

test('airstrike and dynamite are in the row only while you hold one', () => {
  const always = ['bazooka', 'grenade', 'cluster', 'shotgun'];
  assert.deepEqual(carried({ airstrike: 0, dynamite: 0 }), always);
  assert.deepEqual(carried({ airstrike: 1, dynamite: 2 }), [...always, 'airstrike', 'dynamite']);
});

test('try-out: a shot locks and uses up a crate weapon', () => {
  const you = answer(YOU, { type: 'fire', x: 0.5 });
  assert.deepEqual([you.locked, you.stock.airstrike, you.weapon], [true, 0, 'bazooka']);
});

test('try-out: a picked weapon comes back as yours', () => {
  assert.equal(answer(YOU, { type: 'weapon', weapon: 'grenade' }).weapon, 'grenade');
});
