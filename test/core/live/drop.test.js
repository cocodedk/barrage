// Dropping in under a parachute.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dropIn } from '../../../src/core/live/drop.js';
import { locked } from '../../../src/core/live/hands.js';
import { explode, bodyCentre } from '../../../src/core/explode.js';
import { makeRng } from '../../../src/core/rng.js';
import { DT, GROUND, eventsOf, setFloor, solidRect } from '../helpers.js';
import { party, runLive, everyone } from './helpers.js';

// A party in the air over flat ground; [world, the first soldier].
function falling() {
  const world = party();
  setFloor(world, GROUND);
  return [world, everyone(world)[0]];
}

test('a round starts with everybody under a parachute', () => {
  const world = party([2, 1]);
  assert.ok(everyone(world).every((u) => u.chute && u.alive && !u.onGround));
  assert.deepEqual(eventsOf(world, 'drop').map((e) => e.unit), [1, 2, 3]);
});

test('a landing costs no HP and ends the parachute', () => {
  const [world, u] = falling();
  runLive(world, 5);
  assert.deepEqual([u.y, u.onGround, u.chute, u.hp], [GROUND - 1, true, false, 100]);
});

test('he steers while he falls', () => {
  const [world, u] = falling();
  u.x = 900;
  runLive(world, 1, { 1: { dir: -1 } });
  assert.ok(u.chute && u.x < 840 && u.facing === -1, `x ${u.x}`);
});

test('no blast hurts, moves or marks a soldier under a parachute', () => {
  const [world, u] = falling();
  const c = bodyCentre(u);
  explode(world, c.x, c.y, 70, 75, 2);
  assert.deepEqual([u.hp, u.vx, u.lastHitBy], [100, 0, null]);
});

test('he cannot shoot before he has landed', () => {
  const [world, u] = falling();
  const shot = { 1: { aim: { a: 1, p: 0.5 }, fire: true } };
  runLive(world, DT, shot);
  assert.deepEqual([locked(world, u), world.projectiles.length], [true, 0]);
  runLive(world, 5);
  runLive(world, DT, shot);
  assert.equal(world.projectiles.length, 1);
});

test('a soldier who comes back is whole again, and nobody has hit him', () => {
  const [world, u] = falling();
  Object.assign(u, { hp: 0, alive: false, lastHitBy: 2, vx: 50, chute: false });
  dropIn(world, u, makeRng(1));
  assert.deepEqual([u.hp, u.alive, u.lastHitBy, u.vx, u.chute], [100, true, null, 0, true]);
});

test('drops pick dry ground while there is any', () => {
  const [world, u] = falling();
  setFloor(world, world.liquidY + 10);
  solidRect(world, 700, 720, GROUND);
  for (let seed = 0; seed < 10; seed++) {
    dropIn(world, u, makeRng(seed));
    assert.ok(u.x >= 700 && u.x < 720, `x ${u.x}`);
  }
});

test('without dry ground he drops into the liquid and drowns', () => {
  const [world, u] = falling();
  setFloor(world, world.terrain.h);
  runLive(world, 6);
  assert.ok(eventsOf(world, 'death').some((e) => e.unit === u.id));
});
