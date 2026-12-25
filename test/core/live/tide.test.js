// What the sky and the sea do to a round: the wind that turns and the tide that ends it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TIDE_START } from '../../../src/core/live/tide.js';
import { makeRng } from '../../../src/core/rng.js';
import { DT, GROUND, eventsOf } from '../helpers.js';
import { party, standing, runLive, everyone } from './helpers.js';

const winds = (world) => eventsOf(world, 'wind');

// Everybody on flat ground at 2:00, with the liquid 5 px below their feet.
function atTide() {
  const world = standing();
  const y = GROUND - 1 + 5;
  world.level = { ...world.level, liquid: { ...world.level.liquid, y } };
  world.liquidY = y;
  world.live.time = TIDE_START;
  return world;
}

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

test('the liquid lies still until 2:00', () => {
  const world = standing();
  world.live.time = TIDE_START - 1;
  runLive(world, 0.9);
  assert.deepEqual([world.liquidY, eventsOf(world, 'tide')], [world.level.liquid.y, []]);
});

test('from 2:00 the liquid rises by 10 px/s, called out once', () => {
  const world = standing();
  world.live.time = TIDE_START;
  runLive(world, 3);
  assert.ok(Math.abs(world.level.liquid.y - world.liquidY - 30) < 0.01, `y ${world.liquidY}`);
  assert.deepEqual(eventsOf(world, 'tide'), [{ type: 'tide' }]);
});

test('a soldier standing on the ground drowns when the surface reaches him', () => {
  const world = atTide();
  const [u] = everyone(world);
  runLive(world, 0.4);
  assert.ok(u.alive);
  runLive(world, 0.2);
  assert.equal(u.alive, false);
});

test('a finished round stops the tide', () => {
  const world = atTide();
  world.live.phase = 'over';
  runLive(world, 1);
  assert.equal(world.liquidY, world.level.liquid.y);
});

test('a round where nobody shoots ends by itself', () => {
  const world = party([2, 1]);
  runLive(world, TIDE_START + 120);
  assert.equal(world.live.phase, 'over');
});
