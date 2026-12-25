// The liquid of a round: it never rises, and only a hole that reaches it lets a soldier fall in.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GROUND, eventsOf } from '../helpers.js';
import { standing, runLive, everyone } from './helpers.js';

test('the liquid never rises, however long the round is', () => {
  const world = standing();
  runLive(world, 300);
  assert.equal(world.liquidY, world.level.liquid.y);
  assert.deepEqual([world.live.phase, everyone(world).every((u) => u.alive)], ['fight', true]);
});

for (const [name, above, alive] of [['above the liquid is safe', 40, true], ['down to the liquid drowns him', -10, false]]) {
  test(`a hole that ends ${name}`, () => {
    const world = standing();
    const [u] = everyone(world);
    const bottom = world.liquidY - above;
    for (let y = GROUND; y < bottom - 30; y += 10) world.terrain.carve(u.x, y, 30);
    world.terrain.carve(u.x, bottom - 30, 30);
    u.chute = true; // so that only the liquid can hurt him, not the fall
    runLive(world, 2);
    assert.deepEqual([u.alive, eventsOf(world, 'splash').length], [alive, alive ? 0 : 1]);
    assert.ok(Math.abs(u.y - Math.min(bottom, world.liquidY)) < 10, `he fell to ${u.y}`);
  });
}
