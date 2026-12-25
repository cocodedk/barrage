import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tension } from '../../../src/core/live/tension.js';
import { TIDE_START } from '../../../src/core/live/tide.js';
import { DT } from '../helpers.js';
import { party, standing, runLive, everyone } from './helpers.js';

test('tension grows as the weaker team runs out of lives and soldiers', () => {
  const world = standing([4, 4]);
  const at = [8, 2, 0].map((lives) => {
    world.live.lives = [8, lives];
    return tension(world);
  });
  everyone(world)[4].alive = false;
  at.push(tension(world));
  assert.ok(at.every((t, i) => i === 0 || t > at[i - 1]), at.join(' '));
});

test('a team down to its last soldier is as tense as it gets', () => {
  const world = standing();
  world.live.lives = [2, 0];
  assert.equal(tension(world), 1);
});

test('the rising liquid adds tension', () => {
  const world = standing([4, 4]);
  const before = tension(world);
  world.liquidY -= 100;
  assert.ok(tension(world) > before);
  world.liquidY = -100; // over the top of the world
  assert.equal(tension(world), 1);
});

test('tension stays within 0..1 and never falls during the tide', () => {
  const world = party([4, 3]);
  world.live.time = TIDE_START;
  for (let last = 0; world.live.phase === 'fight';) {
    runLive(world, DT);
    const now = tension(world);
    assert.ok(now >= last && now <= 1, `${last} -> ${now}`);
    last = now;
  }
});
