// The wind that turns during a round.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../../../src/core/rng.js';
import { eventsOf } from '../helpers.js';
import { standing, runLive } from './helpers.js';

const winds = (world) => eventsOf(world, 'wind');

test('the wind is announced 2 s before it changes', () => {
  const world = standing();
  runLive(world, 17.9);
  assert.deepEqual(winds(world), []);
  runLive(world, 0.2);
  const [{ wind }] = winds(world);
  assert.deepEqual([winds(world), world.wind], [[{ type: 'wind', soon: true, wind }], 0]);
  runLive(world, 1.8);
  assert.equal(world.wind, 0);
  runLive(world, 0.2);
  assert.deepEqual([winds(world).at(-1), world.wind], [{ type: 'wind', soon: false, wind }, wind]);
  assert.ok(wind !== 0 && Math.abs(wind) <= world.level.windMax, `wind ${wind}`);
});

test('the wind changes every 20 s', () => {
  const world = standing();
  runLive(world, 60.1);
  assert.equal(winds(world).filter((e) => !e.soon).length, 3);
});

for (const [roll, share] of [[0, -1], [0.75, 0.5]]) {
  test(`a roll of ${roll} blows at ${share} of the level's strongest wind`, () => {
    const world = standing();
    runLive(world, 20.1, {}, () => roll);
    assert.equal(world.wind, share * world.level.windMax);
  });
}

test('a seed gives the same winds', () => {
  const blow = (seed) => {
    const world = standing();
    runLive(world, 45, {}, makeRng(seed));
    return winds(world).map((e) => e.wind);
  };
  assert.deepEqual(blow(5), blow(5));
  assert.notDeepEqual(blow(5), blow(6));
});
