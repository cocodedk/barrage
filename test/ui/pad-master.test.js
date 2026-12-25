// The game master's one button.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DOUBLE_TAP_MS, createMasterButton, masterMove } from '../../src/ui/pad/master.js';

const move = (state, more = {}) => masterMove({ state, master: true, canStart: true, ...more });

test('Start waits until both teams have a player', () => {
  assert.deepEqual([move('lobby').type, move('lobby').ready], ['start', true]);
  assert.equal(move('lobby', { canStart: false }).ready, false);
});

test('a fight can be paused, also while the game master is dead or out, or a team has left', () => {
  for (const state of ['alive', 'dead', 'out']) {
    const { type, ready } = move(state, { canStart: false });
    assert.deepEqual([type, ready], ['pause', true]);
  }
});

test('a paused fight goes on with the same message', () => {
  assert.equal(move('paused').type, 'pause');
});

test('between rounds the game master can have the next one at once', () => {
  assert.deepEqual([move('between').label, move('between').type], ['Next round', 'again']);
});

test('after the match there is Play again, unless a team has left', () => {
  assert.deepEqual([move('over').type, move('over').ready], ['again', true]);
  assert.equal(move('over', { canStart: false }).ready, false);
});

test('nobody else has the button, and nobody has it while the line is lost', () => {
  assert.equal(move('lobby', { master: false }), null);
  assert.equal(move('lost'), null);
});

test('a double tap is one tap, or it would pause and go on at once', (t) => {
  const el = { append() {}, classList: { toggle() {} }, addEventListener: (type, f) => { el.tap = f; } };
  globalThis.document = { createElement: () => el };
  t.after(() => delete globalThis.document);
  const sent = [];
  createMasterButton((m) => sent.push(m.type)).render({ state: 'alive', master: true });
  for (const timeStamp of [1000, 999 + DOUBLE_TAP_MS, 1000 + DOUBLE_TAP_MS]) el.tap({ timeStamp });
  assert.deepEqual(sent, ['pause', 'pause']);
});
