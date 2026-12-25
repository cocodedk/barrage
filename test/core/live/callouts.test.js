// The moments worth shouting about.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DROP_WAIT } from '../../../src/core/live/lives.js';
import { DT, eventsOf } from '../helpers.js';
import { party, standing, runLive, everyone } from './helpers.js';

const unit = (world, id) => everyone(world).find((u) => u.id === id);
const callouts = (world) => eventsOf(world, 'callout');
const kinds = (world) => callouts(world).map((e) => e.kind);

// `by` finishes off `victim` on the next tick; returns the kinds that tick called out.
function kill(world, by, victim) {
  world.events.length = 0;
  Object.assign(unit(world, victim), { alive: true, hp: 0, lastHitBy: by });
  runLive(world, DT);
  return kinds(world);
}

// `victim`, last hit by `by`, is in the liquid on the next tick.
function sink(world, by, victim) {
  Object.assign(unit(world, victim), { y: world.liquidY, lastHitBy: by });
  runLive(world, DT);
}

test('a kill names the killer and his victim', () => {
  const world = standing();
  kill(world, 1, 2);
  assert.deepEqual(callouts(world)[0], { type: 'callout', kind: 'kill', unit: 1, victim: 2 });
});

test('only the first kill of a round is first blood', () => {
  const world = standing([1, 3]);
  assert.deepEqual(kill(world, 1, 2), ['kill', 'first-blood']);
  assert.ok(!kill(world, 3, 1).includes('first-blood'));
});

test('two kills within 5 s are a double', () => {
  const world = standing([1, 3]);
  kill(world, 1, 2);
  runLive(world, 4.8);
  assert.deepEqual(kill(world, 1, 3), ['kill', 'double']);
});

test('a third kill right after a double is not another one', () => {
  const world = standing([1, 3]);
  kill(world, 1, 2);
  kill(world, 1, 3);
  assert.deepEqual(kill(world, 1, 4), ['kill']);
});

test('two kills more than 5 s apart are no double', () => {
  const world = standing([1, 3]);
  kill(world, 1, 2);
  runLive(world, 5.1);
  assert.deepEqual(kill(world, 1, 3), ['kill']);
});

test('killing the one who killed you last is revenge, once', () => {
  const world = standing([1, 3]);
  kill(world, 2, 1);
  assert.deepEqual(kill(world, 1, 2), ['kill', 'revenge']);
  runLive(world, 6);
  assert.deepEqual(kill(world, 1, 2), ['kill']);
});

test('a death by his own hand is an own goal, never a kill', () => {
  const world = standing();
  kill(world, 1, 1);
  assert.deepEqual(callouts(world), [{ type: 'callout', kind: 'own-goal', unit: 1, victim: 1 }]);
});

test('drowning by his own push is an own goal, not a swim', () => {
  const world = standing();
  sink(world, 1, 1);
  assert.deepEqual(kinds(world), ['own-goal']);
});

test('an own goal does not spill first blood', () => {
  const world = standing();
  kill(world, 1, 1);
  assert.deepEqual(kill(world, 1, 2), ['kill', 'first-blood']);
});

test('knocking somebody into the liquid is a swim', () => {
  const world = standing();
  sink(world, 1, 2);
  assert.deepEqual(kinds(world), ['kill', 'first-blood', 'swim']);
  assert.deepEqual(callouts(world).at(-1), { type: 'callout', kind: 'swim', unit: 1, victim: 2 });
});

test('a death nobody caused is not called out', () => {
  const world = standing();
  sink(world, null, 2);
  assert.deepEqual([eventsOf(world, 'death').length, callouts(world)], [1, []]);
});

test('the deciding kill is called out, a death after it is not', () => {
  const world = standing();
  world.live.lives = [0, 0];
  assert.ok(kill(world, 1, 2).includes('kill'));
  assert.equal(world.live.phase, 'over');
  assert.deepEqual(kill(world, 1, 1), []);
});

test('the last one standing without lives makes a last stand, once', () => {
  const world = standing([2, 1]);
  world.live.lives = [0, 2];
  kill(world, null, 1);
  runLive(world, 1);
  assert.deepEqual(callouts(world), [{ type: 'callout', kind: 'last-stand', unit: 2, victim: null }]);
});

test('no last stand while somebody waits to come back', () => {
  const world = standing([2, 1]);
  world.live.lives = [1, 2];
  assert.deepEqual(kill(world, null, 1), []);
});

test('dropping in on the last life is a last stand', () => {
  const world = standing();
  world.live.lives = [1, 2];
  kill(world, null, 1);
  runLive(world, DROP_WAIT + 0.1);
  assert.deepEqual(kinds(world), ['last-stand']);
});

test('a round does not start with a last stand', () => {
  const world = party();
  runLive(world, DT);
  assert.deepEqual(callouts(world), []);
});

test('no last stand in a round that is over', () => {
  const world = standing([2, 1]);
  world.live.lives = [0, 0];
  unit(world, 3).hp = 0;
  assert.deepEqual(kill(world, null, 1), []);
});
