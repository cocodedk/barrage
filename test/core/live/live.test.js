import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DT, eventsOf } from '../helpers.js';
import { party, standing, runLive, everyone } from './helpers.js';

test('every player gets a soldier with his id, name and colour, in his own team', () => {
  const world = party([1, 2]);
  assert.deepEqual(world.teams.map((t) => t.units.map((u) => [u.id, u.name, u.team, u.color])), [
    [[1, 'P1', 0, '#000000']],
    [[2, 'P2', 1, '#000001'], [3, 'P3', 1, '#000002']],
  ]);
});

test('two soldiers move and fire in the same tick', () => {
  const world = standing();
  const input = { dir: 1, aim: { a: 1, p: 0.5 }, fire: true };
  const before = everyone(world).map((u) => u.x);
  runLive(world, DT, { 1: input, 2: input });
  assert.ok(everyone(world).every((u, i) => u.x > before[i]));
  assert.deepEqual(world.projectiles.map((p) => p.by), [1, 2]);
});

test('a soldier without input stands still', () => {
  const world = standing();
  runLive(world, 0.5, { 1: { dir: 1 } });
  assert.equal(everyone(world)[1].x, 600);
});

test('a killed soldier dies in real time too', () => {
  const world = standing();
  everyone(world)[1].hp = 0;
  runLive(world, DT);
  assert.equal(eventsOf(world, 'death')[0].unit, 2);
});
