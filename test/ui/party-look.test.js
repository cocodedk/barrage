import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WORLD_W, WORLD_H } from '../../src/core/terrain-gen.js';
import { rgb } from '../../src/ui/sprites.js';
import { DROP_RING, TAG_H, ageDrops, placeTags, soldierColor } from '../../src/ui/party-look.js';

const SEATS = [0, 1, 2, 3];
const apart = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));
const HALF = TAG_H / 2;

test('the four of a team can be told apart by their shade', () => {
  for (const team of [0, 1]) {
    const all = SEATS.map((seat) => soldierColor(team, seat));
    all.forEach((a, i) => all.slice(i + 1).forEach((b) => assert.ok(apart(a, b) > 40, `${a} and ${b}`)));
  }
});

test('every shade reads as its team: plainly blue for Blue, plainly red for Red', () => {
  for (const seat of SEATS) {
    const [r, g, b] = rgb(soldierColor(0, seat));
    assert.ok(b - r > 100 && b > g, `blue seat ${seat}`);
    const [r1, g1, b1] = rgb(soldierColor(1, seat));
    assert.ok(r1 - g1 > 100 && r1 - b1 > 100, `red seat ${seat}`);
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
