// A phone's messages, turned into what stepLive wants on each tick. Nothing a phone says is trusted.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newHand, takeMessage, tickInput } from '../../src/ui/party/hand.js';

// The input of the first tick after `messages`, and the hand it came from.
function after(...messages) {
  const hand = newHand();
  for (const msg of messages) takeMessage(hand, msg);
  return { hand, input: tickInput(hand) };
}
const AIM = { type: 'aim', a: 1, p: 0.5 };
const IDLE = { dir: 0, jump: false, weapon: null, aim: null, fire: false };

test('the last aim is there on every tick until aimEnd', () => {
  const { hand, input } = after(AIM);
  assert.deepEqual(input.aim, { a: 1, p: 0.5 });
  assert.deepEqual(tickInput(hand).aim, { a: 1, p: 0.5 });
  takeMessage(hand, { type: 'aimEnd' });
  assert.equal(tickInput(hand).aim, null);
});

test('fire shoots along its own aim for one tick and ends the pull', () => {
  const { hand, input } = after(AIM, { type: 'fire', a: 2, p: 0.9 });
  assert.deepEqual([input.fire, input.aim], [true, { a: 2, p: 0.9 }]);
  assert.deepEqual(tickInput(hand), IDLE);
});

test('an aim that comes right after a shot does not bend the shot', () => {
  const { hand, input } = after({ type: 'fire', a: 2, p: 0.9 }, AIM);
  assert.deepEqual(input.aim, { a: 2, p: 0.9 });
  assert.deepEqual(tickInput(hand).aim, { a: 1, p: 0.5 });
});

test('a jump and a chosen weapon last one tick, a walk goes on', () => {
  const { hand, input } = after({ type: 'jump' }, { type: 'weapon', weapon: 'grenade' }, { type: 'move', dir: -1 });
  assert.deepEqual(input, { ...IDLE, dir: -1, jump: true, weapon: 'grenade' });
  assert.deepEqual(tickInput(hand), { ...IDLE, dir: -1 });
});

test('numbers are clamped: a pull to full power, a strike to the world, a walk to one step', () => {
  assert.deepEqual(after({ type: 'aim', a: 0, p: 99 }).input.aim, { a: 0, p: 1 });
  assert.deepEqual(after({ type: 'aim', x: -7 }).input.aim, { x: 0 });
  assert.equal(after({ type: 'move', dir: 5000 }).input.dir, 1);
});

test('nonsense in the middle of a pull leaves the aim where it was', () => {
  assert.deepEqual(after(AIM, { type: 'aim', a: 'up' }).input.aim, { a: 1, p: 0.5 });
});

test('nonsense changes nothing', () => {
  const junk = [
    { type: 'aim', a: '1', p: null }, { type: 'fire' }, { type: 'fire', a: NaN, p: 1 }, { type: 'move', dir: 'left' },
    { type: 'weapon', weapon: 'nuke' }, { type: 'weapon', weapon: {} }, { type: '__proto__' }, { type: 'boom' },
  ];
  for (const msg of junk) assert.deepEqual(after(msg).input, IDLE, JSON.stringify(msg));
});
