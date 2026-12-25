import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GROUND, flatWorld, hero } from '../core/helpers.js';
import { aimers } from '../../src/ui/aiming.js';

const nobody = () => false;
const hands = (over = {}) => ({
  weapon: 'bazooka', stock: { airstrike: 0, dynamite: 0 }, power: 0, aiming: false, markerX: null, lockLeft: 0, ...over,
});

// A flat party world: all six soldiers with their own hands, no turn.
function partyWorld() {
  const world = flatWorld();
  delete world.turn;
  world.live = { phase: 'fight' };
  for (const team of world.teams) for (const u of team.units) u.hands = hands();
  return world;
}
const ids = (list) => list.map((a) => a.unit.id);

test('a turn game: only the active soldier aims, with the turn\'s weapon and charge', () => {
  const world = flatWorld();
  Object.assign(world.turn, { weapon: 'grenade', power: 0.4, charging: true });
  assert.deepEqual(aimers(world, null), [
    { unit: hero(world), weapon: 'grenade', power: 0.4, charging: true, spot: null },
  ]);
});

test('a turn game: the airstrike marker is the cursor', () => {
  const cursor = { x: 700, y: 640 };
  assert.equal(aimers(flatWorld(), cursor)[0].spot, cursor);
});

test('a turn game: nobody aims once the shot is fired', () => {
  const world = flatWorld();
  world.turn.phase = 'flying';
  assert.deepEqual(aimers(world, null), []);
});

test('a turn game: a dead soldier does not aim', () => {
  const world = flatWorld();
  hero(world).alive = false;
  assert.deepEqual(aimers(world, null), []);
});

test('party mode: every living, unlocked soldier aims with his own hands', () => {
  const world = partyWorld();
  world.teams[0].units[1].alive = false;
  const last = world.teams[1].units[2];
  last.hands = hands({ weapon: 'cluster', power: 0.7, aiming: true });
  const list = aimers(world, null, (w, u) => w === world && u.id === 3);
  assert.deepEqual(ids(list), [0, 2, 4, 5]);
  assert.deepEqual(list[3], { unit: last, weapon: 'cluster', power: 0.7, charging: true, spot: null });
});

test('party mode: nobody aims under a parachute', () => {
  const world = partyWorld();
  hero(world).chute = true;
  assert.deepEqual(ids(aimers(world, null, nobody)), [1, 2, 3, 4, 5]);
});

test('party mode: nobody aims when the round is over', () => {
  const world = partyWorld();
  world.live.phase = 'over';
  assert.deepEqual(aimers(world, null, nobody), []);
});

test('party mode: the airstrike marker lies on the ground', () => {
  const world = partyWorld();
  hero(world).hands = hands({ weapon: 'airstrike', markerX: 900 });
  assert.deepEqual(aimers(world, null, nobody)[0].spot, { x: 900, y: GROUND });
});

test('party mode: the airstrike marker floats where liquid covers the ground', () => {
  const world = partyWorld();
  hero(world).hands = hands({ weapon: 'airstrike', markerX: 900 });
  world.liquidY = GROUND - 50;
  assert.deepEqual(aimers(world, null, nobody)[0].spot, { x: 900, y: GROUND - 50 });
});
