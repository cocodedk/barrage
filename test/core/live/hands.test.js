// Weapon, aim, trigger and the lock.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { locked, MIN_LOCK } from '../../../src/core/live/hands.js';
import { DT, eventsOf } from '../helpers.js';
import { standing, runLive, everyone } from './helpers.js';

const UP = Math.PI * 0.5;
const PULL = { a: 1, p: 0.5 };

// One soldier per team, the first with a stock of every limited weapon; [world, the first one].
function alone() {
  const world = standing();
  const [u] = everyone(world);
  u.hands.stock = { airstrike: 2, dynamite: 2 };
  return [world, u];
}
const fires = (world) => eventsOf(world, 'fire').length;

// Fire once and return the seconds until he is free again.
function lockTime(world, u, weapon, aim) {
  runLive(world, DT, { [u.id]: { weapon, aim, fire: true } });
  assert.equal(fires(world), 1);
  let t = DT;
  for (; locked(world, u) && t < 20; t += DT) runLive(world, DT);
  return t;
}

test('a pull shows as aim, facing and power while it lasts', () => {
  const [world, u] = alone();
  runLive(world, DT, { 1: { aim: { a: Math.PI - 0.5, p: 0.7 } } });
  assert.deepEqual([u.facing, u.hands.power, u.hands.aiming], [-1, 0.7, true]);
  assert.ok(Math.abs(u.aim - 0.5) < 1e-9, `aim ${u.aim}`);
});

test('a cancelled pull fires nothing', () => {
  const [world, u] = alone();
  runLive(world, DT, { 1: { aim: PULL } });
  runLive(world, DT);
  assert.deepEqual([u.hands.aiming, u.hands.power, fires(world)], [false, 0, 0]);
});

test('the aim holds against the walking direction', () => {
  const [world, u] = alone();
  runLive(world, 0.2, { 1: { dir: -1, aim: { a: 0, p: 1 } } });
  assert.equal(u.facing, 1);
});

test('a shell leaves along the aim it was fired with', () => {
  const [world] = alone();
  runLive(world, DT, { 1: { aim: { a: Math.PI, p: 1 }, fire: true } });
  assert.ok(world.projectiles[0].vx < -800, `vx ${world.projectiles[0].vx}`);
});

test('the airstrike marker is a share of the world width', () => {
  const [world, u] = alone();
  runLive(world, DT, { 1: { weapon: 'airstrike', aim: { x: 0.5 } } });
  assert.equal(u.hands.markerX, 960);
  runLive(world, DT, { 1: { aim: { x: 0.5 }, fire: true } });
  assert.deepEqual(world.projectiles.map((p) => p.x), [880, 920, 960, 1000, 1040]);
});

test('an airstrike on a NaN spot does not fire', () => {
  const [world] = alone();
  runLive(world, DT, { 1: { weapon: 'airstrike', aim: { x: NaN }, fire: true } });
  assert.equal(fires(world), 0);
});

test('a locked soldier cannot aim, change weapon or fire', () => {
  const [world, u] = alone();
  runLive(world, DT, { 1: { aim: { a: UP, p: 1 }, fire: true } });
  const { aim } = u;
  runLive(world, 2, { 1: { weapon: 'shotgun', aim: PULL, fire: true } });
  assert.ok(locked(world, u));
  assert.deepEqual([u.aim, u.hands.weapon, u.hands.aiming, fires(world)], [aim, 'bazooka', false, 1]);
});

test('a locked soldier walks and jumps', () => {
  const [world, u] = alone();
  runLive(world, DT, { 1: { weapon: 'dynamite', aim: PULL, fire: true } });
  const { x } = u;
  runLive(world, 1, { 1: { dir: 1, jump: true } });
  assert.ok(locked(world, u) && u.x > x + 30, `x ${x} -> ${u.x}`);
  assert.ok(eventsOf(world, 'jump').length > 0);
});

test('a shot locks only its shooter', () => {
  const [world, u] = alone();
  runLive(world, DT, { 1: { aim: PULL, fire: true } });
  assert.deepEqual([locked(world, u), locked(world, everyone(world)[1])], [true, false]);
});

test('the shotgun locks for the shortest time', () => {
  const [world, u] = alone();
  const t = lockTime(world, u, 'shotgun', { a: UP, p: 1 });
  assert.ok(t >= MIN_LOCK && t < MIN_LOCK + 0.1, `${t} s`);
});

test('dynamite locks until its fuse has burned down', () => {
  const [world, u] = alone();
  const t = lockTime(world, u, 'dynamite', PULL);
  assert.ok(Math.abs(t - 4) < 0.1, `${t} s`);
});

test('a cluster bomb locks until its last bomblet is gone', () => {
  const [world, u] = alone();
  const t = lockTime(world, u, 'cluster', PULL);
  assert.ok(t > 3.2, `${t} s`);
  assert.equal(eventsOf(world, 'explosion').length, 6);
});

test('an airstrike locks until its last missile is gone', () => {
  const [world, u] = alone();
  world.terrain.carve(1040, 800, 60); // the last missile falls into a pit
  lockTime(world, u, 'airstrike', { x: 0.5 });
  assert.equal(eventsOf(world, 'explosion').length, 5);
});

test('a shell that leaves the world unlocks its shooter', () => {
  const [world, u] = alone();
  assert.ok(lockTime(world, u, 'bazooka', { a: Math.PI * 0.9, p: 1 }) < 2);
  assert.equal(eventsOf(world, 'explosion').length, 0);
});

test('a dead shooter stays locked until his shot has ended', () => {
  const [world, u] = alone();
  runLive(world, DT, { 1: { aim: { a: UP, p: 0.8 }, fire: true } });
  u.hp = 0;
  runLive(world, MIN_LOCK + 0.5);
  assert.deepEqual([u.alive, locked(world, u)], [false, true]);
  runLive(world, 1.2); // still dead: his next drop would tie his hands again
  assert.equal(locked(world, u), false);
});

test('a dead soldier cannot shoot', () => {
  const [world, u] = alone();
  Object.assign(u, { hp: 0, alive: false });
  runLive(world, DT, { 1: { aim: PULL, fire: true } });
  assert.equal(fires(world), 0);
});

const NONSENSE = {
  'a NaN aim': { aim: { a: NaN, p: 1 }, fire: true },
  'a pull without power': { aim: { a: 1 }, fire: true },
  'fire without an aim': { fire: true },
  'an unknown weapon': { weapon: 'nuke' },
  'a NaN direction with a jump': { dir: NaN, jump: true },
};
for (const [what, input] of Object.entries(NONSENSE)) {
  test(`${what} is ignored`, () => {
    const [world, u] = alone();
    const { x, aim } = u;
    runLive(world, DT, { 1: input });
    assert.deepEqual([u.x, u.vx, u.aim, u.hands.weapon, fires(world)], [x, 0, aim, 'bazooka', 0]);
  });
}

test('a pull beyond the limits counts as a full one', () => {
  const [world, u] = alone();
  runLive(world, DT, { 1: { aim: { a: 1, p: 40 } } });
  assert.equal(u.hands.power, 1);
});
