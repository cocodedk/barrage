// Who is in the party: phones that join, leave, come back and give up their seat, in and between rounds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GONE_COLOR, soldierColor } from '../../src/ui/party-look.js';
import { winnersOf } from '../../src/ui/party/cards.js';
import { BOTH, end, fighting, join, match, run, soldier, soldiers } from './match-rig.js';

test('team mates get different shades, and a seat given up passes its shade on', () => {
  const m = match(join(1, 0), join(2, 0), { type: 'gone', id: 1 }, join(3, 0));
  assert.deepEqual([...m.players.values()].map((p) => p.color), [soldierColor(0, 1), soldierColor(0, 0)]);
});

test('a phone that leaves stops walking, and its soldier stays', () => {
  const m = fighting();
  const start = soldier(m, 1).x;
  m.receive({ type: 'move', id: 1, dir: 1 });
  run(m, 5);
  assert.ok(soldier(m, 1).x > start);
  m.receive({ type: 'left', id: 1 });
  run(m, 30); // he slides to a halt
  const { x } = soldier(m, 1);
  run(m, 5);
  assert.equal(soldier(m, 1).x, x);
});

test('a phone that leaves lets go of its slingshot', () => {
  const m = fighting();
  m.receive({ type: 'aim', id: 1, a: 1, p: 0.6 });
  run(m, 1);
  assert.equal(soldier(m, 1).hands.aiming, true);
  m.receive({ type: 'left', id: 1 });
  run(m, 1);
  assert.equal(soldier(m, 1).hands.aiming, false);
});

test('a phone that comes back gets the same soldier and hears about him at once', () => {
  const m = fighting();
  m.receive({ type: 'left', id: 1 });
  m.receive(join(1, 0, { back: true }));
  assert.equal(soldiers(m).length, 2);
  run(m, 1);
  assert.equal(m.last(1).state, 'alive');
});

test('the soldier of a seat given up is grey, so nobody shares his shade', () => {
  const m = fighting();
  m.receive({ type: 'gone', id: 2 });
  m.receive(join(3, 1));
  assert.deepEqual(m.world.teams[1].units.map((u) => u.color), [GONE_COLOR, soldierColor(1, 0)]);
});

test('who gave up his seat is not among the winners; who only lost his line is', () => {
  const m = fighting();
  m.receive(join(3, 1));
  m.receive({ type: 'gone', id: 2 });
  m.receive({ type: 'left', id: 3 });
  end(m, 1);
  assert.deepEqual(winnersOf(m).map((u) => u.id), [3]);
});

test('who joins during a round drops in', () => {
  const m = fighting();
  m.receive(join(3, 1));
  run(m, 1);
  assert.equal(m.last(3).state, 'dead');
  run(m, 181);
  assert.equal(m.last(3).state, 'alive');
});

test('a player who was away when the round began is not in it until he comes back', () => {
  const m = match(...BOTH, join(3, 0), { type: 'left', id: 3 }, { type: 'start' });
  m.enter();
  assert.deepEqual(soldiers(m).map((u) => u.id), [1, 2]);
  m.receive(join(3, 0, { back: true }));
  assert.equal(soldiers(m).length, 3);
});

test('the first phone still here is game master', () => {
  const m = match(...BOTH, { type: 'left', id: 1 });
  assert.equal(m.master().id, 2);
  m.receive(join(1, 0, { back: true }));
  assert.equal(m.master().id, 1);
});

test('messages for a soldier nobody has are ignored', () => {
  const m = fighting();
  m.receive({ type: 'fire', id: 9, a: 1, p: 1 });
  m.receive({ type: 'left', id: 9 });
  run(m, 1);
  assert.equal(m.world.projectiles.length, 0);
});
