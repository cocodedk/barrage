// Crates: where they come from, who gets them and what is in them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../../../src/core/rng.js';
import { DT, GROUND, eventsOf, setFloor, solidRect } from '../helpers.js';
import { standing, runLive, everyone } from './helpers.js';

const PULL = { a: 1, p: 0.5 };
const SPOT = { x: 0.5 };

// A round with one crate of `kind` on the ground, `dx` px from the first soldier.
function withCrate(kind, dx = 0) {
  const world = standing();
  const [u] = everyone(world);
  world.live.crates.push({ id: 1, x: u.x + dx, y: GROUND - 1, kind, landed: true });
  return [world, u];
}

test('every 20 s a crate starts to fall', () => {
  const world = standing();
  runLive(world, 19.9);
  assert.deepEqual(world.live.crates, []);
  runLive(world, 0.2);
  const [{ id, x, y, kind, landed }] = world.live.crates;
  assert.deepEqual(eventsOf(world, 'crate'), [{ type: 'crate', id, x, kind }]);
  assert.ok(y < 100 && !landed, `y ${y}`);
  runLive(world, 20);
  assert.deepEqual(eventsOf(world, 'crate').map((e) => e.id), [1, 2]);
});

test('a finished round sends no more crates', () => {
  const world = standing();
  world.live.phase = 'over';
  runLive(world, 21);
  assert.deepEqual(eventsOf(world, 'crate'), []);
});

test('all three kinds come down', () => {
  const kinds = new Set();
  for (let seed = 0; seed < 12; seed++) {
    const world = standing();
    world.live.nextCrate.left = 0;
    runLive(world, DT, {}, makeRng(seed));
    kinds.add(world.live.crates[0].kind);
  }
  assert.deepEqual([...kinds].sort(), ['airstrike', 'dynamite', 'health']);
});

test('a crate falls on dry ground and lies there', () => {
  const world = standing();
  setFloor(world, world.liquidY + 10);
  solidRect(world, 1700, 1720, GROUND);
  world.live.nextCrate.left = 0;
  runLive(world, 6);
  const [{ x, y, landed }] = world.live.crates;
  assert.ok(landed && x >= 1700 && x < 1720 && Math.abs(y - (GROUND - 1)) < 1, `${x}, ${y}`);
});

test('a crate falls on when the ground under it is gone', () => {
  const [world] = withCrate('health', 500);
  const [c] = world.live.crates;
  world.terrain.carve(c.x, GROUND, 40);
  runLive(world, DT);
  assert.ok(!c.landed && c.y > GROUND, `y ${c.y}`);
});

test('a crate in the liquid is lost', () => {
  const [world] = withCrate('health', 500);
  world.live.crates[0].y = world.liquidY;
  runLive(world, DT);
  assert.deepEqual([world.live.crates, eventsOf(world, 'pickup')], [[], []]);
});

test('touching a crate takes it', () => {
  const [world, u] = withCrate('airstrike', 12);
  const { x, y } = world.live.crates[0];
  runLive(world, DT);
  assert.deepEqual([u.hands.stock, world.live.crates], [{ airstrike: 1, dynamite: 0 }, []]);
  assert.deepEqual(eventsOf(world, 'pickup'), [{ type: 'pickup', unit: u.id, kind: 'airstrike', x, y }]);
});

test('a crate out of reach stays where it is', () => {
  const [world] = withCrate('dynamite', 40);
  runLive(world, DT);
  assert.equal(world.live.crates.length, 1);
});

test('the dead take nothing', () => {
  const [world, u] = withCrate('dynamite');
  u.alive = false;
  runLive(world, DT);
  assert.equal(world.live.crates.length, 1);
});

test('two soldiers touching a crate in one tick give it to one of them', () => {
  const [world, u] = withCrate('dynamite', 5);
  const other = everyone(world)[1];
  other.x = u.x + 10;
  runLive(world, DT);
  assert.equal(eventsOf(world, 'pickup').length, 1);
  assert.equal(u.hands.stock.dynamite + other.hands.stock.dynamite, 1);
});

for (const [hp, after] of [[30, 80], [70, 100]]) {
  test(`a health crate takes ${hp} HP to ${after}`, () => {
    const [world, u] = withCrate('health');
    u.hp = hp;
    runLive(world, DT);
    assert.equal(u.hp, after);
  });
}

test('an empty weapon can neither be chosen nor fired', () => {
  const world = standing();
  const [u] = everyone(world);
  runLive(world, DT, { 1: { weapon: 'airstrike', aim: SPOT, fire: true } });
  assert.deepEqual([u.hands.weapon, eventsOf(world, 'fire')], ['bazooka', []]);
});

test('a shot takes one from the stock and leaves the weapon in his hands', () => {
  const world = standing();
  const { hands } = everyone(world)[0];
  hands.stock.airstrike = 2;
  runLive(world, DT, { 1: { weapon: 'airstrike', aim: SPOT, fire: true } });
  assert.deepEqual([hands.stock.airstrike, hands.weapon], [1, 'airstrike']);
});

test('the last one fired puts the bazooka back in his hands', () => {
  const world = standing();
  const { hands } = everyone(world)[0];
  hands.stock.dynamite = 1;
  runLive(world, DT, { 1: { weapon: 'dynamite', aim: PULL, fire: true } });
  assert.deepEqual([hands.stock.dynamite, hands.weapon], [0, 'bazooka']);
});
