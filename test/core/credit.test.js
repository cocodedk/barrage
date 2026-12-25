// Who gets the credit: every shot carries its shooter, and a death names whoever hit last.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WEAPONS, fireWeapon, weaponById } from '../../src/core/weapons.js';
import { explode, resolveDeaths } from '../../src/core/explode.js';
import { stepProjectiles } from '../../src/core/projectiles.js';
import { makeRng } from '../../src/core/rng.js';
import { flatWorld, eventsOf, hero, run, DT, GROUND } from './helpers.js';

const deathOf = (world, u) => eventsOf(world, 'death').find((e) => e.unit === u.id);

// A shooter facing an enemy 40 px away; everybody else is far off.
function duel() {
  const world = flatWorld();
  const shooter = world.teams[0].units[2];
  const victim = world.teams[1].units[0];
  victim.x = shooter.x + 40;
  shooter.aim = 0;
  return { world, shooter, victim };
}

for (const w of WEAPONS) {
  test(`${w.id}: a hit is credited to the shooter`, () => {
    const { world, shooter, victim } = duel();
    fireWeapon(world, shooter, w, 0.1, { x: victim.x });
    run(world, 5);
    assert.ok(victim.hp < 100, `hp ${victim.hp}`);
    assert.equal(victim.lastHitBy, shooter.id);
  });
}

test('bomblets belong to whoever threw the cluster bomb', () => {
  const { world, shooter } = duel();
  fireWeapon(world, shooter, weaponById('cluster'), 0.5);
  world.projectiles[0].fuse = DT;
  stepProjectiles(world, DT, makeRng(1));
  assert.deepEqual(world.projectiles.map((p) => [p.kind, p.by]), Array(5).fill(['bomblet', shooter.id]));
});

test('nobody has hit a new soldier', () => {
  assert.equal(hero(flatWorld()).lastHitBy, null);
});

test('the last of two hits gets the credit', () => {
  const { world, shooter, victim } = duel();
  victim.lastHitBy = 1;
  fireWeapon(world, shooter, weaponById('shotgun'), 1);
  assert.equal(victim.lastHitBy, shooter.id);
});

test('a push that costs no HP is credited too', () => {
  const { world, shooter, victim } = duel();
  explode(world, victim.x - 45, victim.y - 10, 40, 50, shooter.id);
  assert.deepEqual([victim.hp, victim.vx > 0, victim.lastHitBy], [100, true, shooter.id]);
});

test('a fall after a push is credited to the pusher', () => {
  const { world, shooter, victim } = duel();
  fireWeapon(world, shooter, weaponById('shotgun'), 1);
  Object.assign(victim, { hp: 10, y: GROUND - 300, peakY: GROUND - 300, onGround: false });
  run(world, 2);
  assert.equal(deathOf(world, victim).by, shooter.id);
});

test('a drowning after a push is credited to the pusher', () => {
  const { world, shooter, victim } = duel();
  fireWeapon(world, shooter, weaponById('shotgun'), 1);
  victim.y = world.liquidY + 1;
  run(world, DT);
  assert.equal(deathOf(world, victim).by, shooter.id);
});

test('a death nobody caused names nobody', () => {
  const { world, victim } = duel();
  victim.hp = 0;
  resolveDeaths(world);
  assert.equal(deathOf(world, victim).by, null);
});

test('a chain of deaths credits the first shooter', () => {
  const { world, shooter, victim } = duel();
  const [, second, third] = world.teams[1].units;
  Object.assign(second, { x: victim.x + 20, hp: 1 }); // each only in reach of the one before
  Object.assign(third, { x: second.x + 20, hp: 1 });
  victim.hp = 1;
  fireWeapon(world, shooter, weaponById('shotgun'), 1);
  assert.deepEqual(eventsOf(world, 'death').map((e) => [e.unit, e.by]), [
    [victim.id, shooter.id], [second.id, shooter.id], [third.id, shooter.id],
  ]);
});
