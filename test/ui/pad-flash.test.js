// When the whole phone lights up, and in which colour.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFlash } from '../../src/ui/pad/flash.js';

const ME = '#1f5cff';
const you = (state, hp = 100, locked = false) => ({ state, hp, locked, color: ME });
const falling = you('alive', 100, true);
// What the last of these messages does.
const last = (...messages) => messages.map(createFlash()).at(-1);

test('a death flashes red once, also when it ends the round', () => {
  const red = last(you('alive', 40), you('dead', 0));
  assert.match(red, /^#f/);
  assert.equal(last(you('alive', 40), you('out', 0)), red);
  assert.equal(last(you('alive', 40), you('dead', 0), you('dead', 0)), null);
});

test('his colour fills the phone when he lands, not while he still falls', () => {
  for (const before of [you('lobby'), you('dead', 0)]) {
    assert.equal(last(before, falling), null);
    assert.equal(last(before, falling, you('alive')), ME);
  }
});

test('a pause under the parachute does not cost him his landing', () => {
  assert.equal(last(you('lobby'), falling, you('paused', 100, true), falling, you('alive')), ME);
});

test('nothing flashes while the fight goes on, nor after a pause or a lost line', () => {
  assert.equal(last(falling, you('alive')), null);
  assert.equal(last(you('lobby'), you('alive'), you('alive', 60, true), you('alive', 60)), null);
  assert.equal(last(you('alive'), you('paused'), you('alive')), null);
  assert.equal(last(you('alive'), you('lost'), you('alive')), null);
});
