// Shared lives, the wait for the next drop, and who wins.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DROP_WAIT } from '../../../src/core/live/lives.js';
import { joinLive } from '../../../src/core/live/live.js';
import { DT, eventsOf } from '../helpers.js';
import { party, standing, runLive, everyone } from './helpers.js';

// Everybody on the ground with `lives` left; the soldiers with these ids die on the next tick.
function dying(sizes, lives, ...ids) {
  const world = standing(sizes);
  world.live.lives = lives;
  for (const u of everyone(world)) if (ids.includes(u.id)) u.hp = 0;
  runLive(world, DT);
  return world;
}
const waiting = (world) => world.live.waiting.map((w) => w.unit);

test('uneven teams share the same lives, and the first drop costs one per soldier', () => {
  assert.deepEqual(party([1, 3]).live.lives, [9 - 1, 9 - 3]);
  assert.deepEqual(party([3, 1]).live.lives, [9 - 3, 9 - 1]);
});

test('a dead soldier drops back in after 3 s for one life', () => {
  const world = dying([1, 1], [2, 2], 1);
  const [u] = everyone(world);
  runLive(world, DROP_WAIT - 0.1);
  assert.deepEqual([u.alive, waiting(world), world.live.lives], [false, [1], [2, 2]]);
  runLive(world, 0.2);
  assert.deepEqual([u.alive, u.chute, waiting(world), world.live.lives], [true, true, [], [1, 2]]);
});

test('two dead soldiers and one life: only one of them waits', () => {
  assert.deepEqual(waiting(dying([3, 1], [1, 1], 1, 2)), [1]);
});

test('a life somebody waits for is not free for the next to die', () => {
  const world = dying([3, 1], [1, 1], 1);
  everyone(world)[1].hp = 0;
  runLive(world, DT);
  assert.deepEqual(waiting(world), [1]);
});

test('a death is not decisive while the team has lives', () => {
  const world = dying([1, 1], [1, 1], 1);
  assert.equal(eventsOf(world, 'death')[0].decisive, false);
  assert.equal(world.live.phase, 'fight');
});

test('the last life ends the round and the other team wins', () => {
  const world = dying([1, 1], [0, 2], 1);
  assert.equal(eventsOf(world, 'death')[0].decisive, true);
  assert.deepEqual([world.live.phase, world.winner], ['over', 1]);
  assert.deepEqual(eventsOf(world, 'win'), [{ type: 'win', winner: 1 }]);
});

test('no lives left does not end the round while somebody stands', () => {
  assert.equal(dying([2, 1], [0, 0], 1).live.phase, 'fight');
});

test('both teams gone in one tick is a draw', () => {
  assert.equal(dying([1, 1], [0, 0], 1, 2).winner, 'draw');
});

test('a finished round keeps its winner', () => {
  const world = dying([1, 1], [0, 0], 1);
  everyone(world)[1].hp = 0;
  runLive(world, 1);
  assert.deepEqual([world.winner, eventsOf(world, 'win').length], [1, 1]);
});

test('a death after the end decides nothing', () => {
  const world = dying([1, 1], [0, 0], 1);
  everyone(world)[1].hp = 0;
  runLive(world, DT);
  assert.deepEqual(eventsOf(world, 'death').map((e) => e.decisive), [true, false]);
});

test('a late joiner brings three lives and enters by the next drop', () => {
  const world = standing([1, 1]);
  joinLive(world, { id: 7, name: 'Late', team: 0, color: '#123456' });
  const late = world.teams[0].units[1];
  runLive(world, DT);
  assert.deepEqual([late.alive, waiting(world)], [false, [7]]);
  runLive(world, DROP_WAIT + 0.1);
  assert.deepEqual([late.alive, late.chute, world.live.lives], [true, true, [4, 2]]);
});

test('a late joiner drops in before teammates who were out, and they share what he has left', () => {
  const world = dying([3, 1], [0, 2], 1, 2);
  joinLive(world, { id: 7, name: 'Late', team: 0, color: '#123456' });
  runLive(world, DT);
  assert.deepEqual(waiting(world), [7, 1, 2]);
});
