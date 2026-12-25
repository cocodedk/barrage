// What every soldier did in a round.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DT, eventsOf } from '../helpers.js';
import { everyone, runLive, standing } from './helpers.js';

const tally = (world, id) => world.live.stats.get(id);
const fire = (world, id, weapon, aim) => runLive(world, DT, { [id]: { weapon, aim, fire: true } });
// To the right, along the row of soldiers 200 px apart.
const shoot = (world, id) => fire(world, id, 'shotgun', { a: 0, p: 1 });

// `victim`, last hit by `by`, dies on the next tick.
function kill(world, by, victim) {
  Object.assign(everyone(world)[victim - 1], { hp: 0, lastHitBy: by });
  runLive(world, DT);
}

test('a kill counts for the killer and a death for the victim', () => {
  const world = standing();
  kill(world, 1, 2);
  assert.deepEqual([tally(world, 1).kills, tally(world, 2).deaths], [1, 1]);
});

test('a killed comrade is a death, but no kill', () => {
  const world = standing([2, 1]);
  kill(world, 1, 2);
  assert.deepEqual([tally(world, 1), tally(world, 2).deaths], [undefined, 1]);
});

test('an own goal and a death nobody caused are no kills', () => {
  const world = standing([1, 2]);
  kill(world, 1, 1);
  kill(world, null, 2);
  assert.deepEqual([tally(world, 1).kills, tally(world, 1).deaths, tally(world, 2).deaths], [0, 1, 1]);
});

test('the deciding kill counts, a death after it does not', () => {
  const world = standing();
  world.live.lives = [0, 0];
  kill(world, 1, 2);
  kill(world, 2, 1);
  assert.deepEqual([tally(world, 1).kills, tally(world, 1).deaths], [1, 0]);
});

test('a shot is as long as from the shooter to the enemy it hits, in soldier lengths', () => {
  const world = standing();
  shoot(world, 1);
  assert.equal(tally(world, 1).longest, 10);
});

test('a shot is measured from where he fired, not from where he has walked since', () => {
  const world = standing();
  const [shooter, enemy] = everyone(world);
  shooter.hands.stock.airstrike = 1;
  fire(world, 1, 'airstrike', { x: enemy.x / world.terrain.w });
  runLive(world, 2, { 1: { dir: -1 } });
  assert.ok(shooter.x < 300);
  assert.equal(tally(world, 1).longest, 10);
});

test('a shorter shot does not take the place of the longest', () => {
  const world = standing();
  shoot(world, 1);
  runLive(world, 1.1);
  everyone(world)[1].x = 460;
  shoot(world, 1);
  assert.equal(tally(world, 1).longest, 10);
});

test('hitting a comrade is no long shot', () => {
  const world = standing([2, 1]);
  shoot(world, 1);
  assert.equal(tally(world, 1).longest, 0);
});

test('his own blast is health he cost himself', () => {
  const world = standing();
  const [u] = everyone(world);
  u.hands.stock.dynamite = 1;
  fire(world, 1, 'dynamite', { a: 0, p: 0 });
  runLive(world, 4.1);
  const [blast] = eventsOf(world, 'damage');
  assert.equal(tally(world, 1).self, blast.amount);
});

test('a fall is not', () => {
  const world = standing();
  Object.assign(everyone(world)[0], { y: 600, peakY: 600, onGround: false });
  runLive(world, 2);
  assert.deepEqual([eventsOf(world, 'damage').length, tally(world, 1)], [1, undefined]);
});
