import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WORLD_W, WORLD_H } from '../../src/core/terrain-gen.js';
import { flatWorld } from '../core/helpers.js';
import { rgb } from '../../src/ui/sprites.js';
import { DROP_RING, TAG_H, ageDrops, placeTags, soldierColor } from '../../src/ui/party-look.js';

const SEATS = [0, 1, 2, 3];
const apart = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));
const HALF = TAG_H / 2;

test('eight players get eight clearly different shades', () => {
  const all = [0, 1].flatMap((team) => SEATS.map((seat) => soldierColor(team, seat)));
  all.forEach((a, i) => all.slice(i + 1).forEach((b) => assert.ok(apart(a, b) > 80, `${a} and ${b}`)));
});

test('every shade is closer to its own team colour than to the other', () => {
  const [blue, red] = flatWorld().teams.map((t) => t.color);
  for (const seat of SEATS) {
    assert.ok(apart(soldierColor(0, seat), blue) < apart(soldierColor(0, seat), red), `blue seat ${seat}`);
    assert.ok(apart(soldierColor(1, seat), red) < apart(soldierColor(1, seat), blue), `red seat ${seat}`);
  }
});

const clash = (a, b) => Math.abs(a.x - b.x) * 2 < a.w + b.w && Math.abs(a.y - b.y) < TAG_H;
function assertClear(tags, count) {
  assert.equal(tags.length, count);
  tags.forEach((a, i) => tags.slice(i + 1).forEach((b) => assert.ok(!clash(a, b))));
}

test('a name tag hangs centred under the feet', () => {
  const [tag] = placeTags([{ x: 500, y: 600, w: 120 }]);
  assert.equal(tag.x, 500);
  assert.ok(tag.y - HALF > 600);
});

test('name tags of soldiers standing together stack instead of overlapping', () => {
  const tags = placeTags(SEATS.map((i) => ({ x: 500 + i * 15, y: 600, w: 120 })));
  assertClear(tags, SEATS.length);
  assert.ok(tags.every((t) => t.y > 600));
});

test('name tags stay inside the world, also for a crowd in the bottom corner', () => {
  const crowd = SEATS.map((i) => ({ x: WORLD_W - 6 - i, y: WORLD_H - 40, w: 160 }));
  const tags = placeTags([...crowd, { x: 4, y: -60, w: 160 }]);
  assertClear(tags, crowd.length + 1);
  for (const t of tags) {
    assert.ok(t.x - 80 >= 0 && t.x + 80 <= WORLD_W);
    assert.ok(t.y - HALF >= 0 && t.y + HALF <= WORLD_H);
  }
});

test('the ring of a soldier who drops in lasts 2 s', () => {
  assert.equal(DROP_RING, 2);
  const drops = new Map([[3, 0]]);
  ageDrops(drops, 1.9);
  assert.deepEqual([...drops.keys()], [3]);
  ageDrops(drops, 0.2);
  assert.equal(drops.size, 0);
});
