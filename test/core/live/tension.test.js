import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tension } from '../../../src/core/live/tension.js';
import { standing, everyone } from './helpers.js';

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
