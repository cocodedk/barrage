// How long a hit counts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DT, GROUND, eventsOf } from '../helpers.js';
import { standing, runLive, everyone } from './helpers.js';

const SHOT = { 1: { weapon: 'shotgun', aim: { a: 0, p: 1 }, fire: true } };

// The first soldier shoots the second from 40 px away.
function shootNeighbour(world) {
  const [shooter, victim] = everyone(world);
  Object.assign(victim, { x: shooter.x + 40, y: GROUND - 1 });
  runLive(world, DT, SHOT);
  assert.equal(victim.lastHitBy, shooter.id);
}

// Who gets the credit when the second soldier is in the liquid on the next tick?
function creditNow(world) {
  everyone(world)[1].y = world.liquidY;
  runLive(world, DT);
  return eventsOf(world, 'death')[0].by;
}

test('a hit counts for just under 5 s', () => {
  const world = standing();
  shootNeighbour(world);
  runLive(world, 4.9);
  assert.equal(creditNow(world), 1);
});

test('after 5 s nobody gets the credit', () => {
  const world = standing();
  shootNeighbour(world);
  runLive(world, 5.1);
  assert.equal(creditNow(world), null);
});

test('a second hit by the same soldier starts the 5 s again', () => {
  const world = standing();
  shootNeighbour(world);
  runLive(world, 3);
  shootNeighbour(world);
  runLive(world, 3);
  assert.equal(creditNow(world), 1);
});

test('a blast out of his reach does not start the 5 s again', () => {
  const world = standing();
  shootNeighbour(world);
  runLive(world, 3);
  world.events.length = 0;
  runLive(world, DT, { 1: { weapon: 'shotgun', aim: { a: -0.75 * Math.PI, p: 1 }, fire: true } }); // behind him
  assert.equal(eventsOf(world, 'explosion').length, 1);
  runLive(world, 3);
  assert.equal(creditNow(world), null);
});
