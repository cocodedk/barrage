// The game master's one button.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { masterMove } from '../../src/ui/pad/master.js';

const move = (state, more = {}) => masterMove({ state, master: true, canStart: true, ...more });

test('Start waits until both teams have a player', () => {
  assert.deepEqual([move('lobby').type, move('lobby').ready], ['start', true]);
  assert.equal(move('lobby', { canStart: false }).ready, false);
});

test('a fight can be paused, also while the game master is dead or out', () => {
  assert.deepEqual(['alive', 'dead', 'out'].map((s) => move(s).type), ['pause', 'pause', 'pause']);
});

test('a paused fight goes on with the same message', () => {
  assert.equal(move('paused').type, 'pause');
});

test('after the match there is Play again, unless a team has left', () => {
  assert.deepEqual([move('over').type, move('over').ready], ['again', true]);
  assert.equal(move('over', { canStart: false }).ready, false);
});

test('nobody else has the button, and nobody has it while the line is lost', () => {
  assert.equal(move('lobby', { master: false }), null);
  assert.equal(move('lost'), null);
});
