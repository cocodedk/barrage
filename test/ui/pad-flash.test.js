// When the whole phone lights up, and in which colour.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flashFor } from '../../src/ui/pad/flash.js';

const ME = '#1f5cff';
const you = (state, hp = 100) => ({ state, hp, color: ME });

test('a death flashes red, also when it ends the round', () => {
  const red = flashFor(you('alive', 40), you('dead', 0));
  assert.match(red, /^#f/);
  assert.equal(flashFor(you('alive', 40), you('over', 0)), red);
});

test('coming into the fight fills the phone with his colour', () => {
  assert.equal(flashFor(you('lobby'), you('alive')), ME);
  assert.equal(flashFor(you('dead', 0), you('alive')), ME);
});

test('nothing flashes while the fight goes on, nor after a pause or a lost line', () => {
  assert.equal(flashFor(you('alive'), you('alive', 60)), null);
  assert.equal(flashFor(you('dead', 0), you('dead', 0)), null);
  assert.equal(flashFor(you('paused'), you('alive')), null);
  assert.equal(flashFor(you('lost'), you('alive')), null);
  assert.equal(flashFor(null, you('lobby')), null);
});
