// The party on the big screen without its pictures: the server's messages in, a round and the phones' "you" out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_HP } from '../../src/core/units.js';
import { soldierColor } from '../../src/ui/party-look.js';
import { BOTH, fighting, join, match, run, soldier } from './match-rig.js';

test('a joined phone hears who it is, and that a lone team cannot start', () => {
  const m = match(join(1, 1));
  assert.deepEqual(m.heard(), [{
    type: 'you', id: 1, hp: MAX_HP, weapon: 'bazooka', stock: { airstrike: 0, dynamite: 0 }, locked: false,
    state: 'lobby', wait: 0, color: soldierColor(1, 0), canStart: false,
  }]);
  m.receive({ type: 'start' });
  assert.equal(m.phase, 'lobby');
});

test('a player in each team makes a start possible', () => {
  const m = match(...BOTH);
  assert.equal(m.last(1).canStart, true);
  m.receive({ type: 'left', id: 2 });
  assert.equal(m.last(1).canStart, false);
});

test('a start stays possible while the level loads and while the last blast ends', () => {
  const m = match(...BOTH, { type: 'start' });
  assert.equal(m.last(1).canStart, true);
  m.enter();
  m.fight();
  m.world.live.lives[1] = 0;
  Object.assign(soldier(m, 2), { chute: false, hp: 0 });
  run(m, 1);
  assert.deepEqual([m.phase, m.last(1).canStart], ['ending', true]);
});

test('"you" is sent only when something changed', () => {
  const m = fighting();
  run(m, 5);
  assert.deepEqual(m.heard(), []);
  soldier(m, 2).hp = 40;
  run(m, 2);
  assert.deepEqual(m.heard().map((y) => [y.id, y.hp]), [[2, 40]]);
});

test('a shot locks its player, and only him, and he hears it on the same tick', () => {
  const m = fighting();
  m.receive({ type: 'fire', id: 1, a: 1, p: 0.6 });
  run(m, 1);
  assert.deepEqual(m.heard().map((y) => [y.id, y.locked]), [[1, true]]);
});

test('a dead player is told once how long he waits', () => {
  const m = fighting();
  soldier(m, 1).hp = 0;
  run(m, 10);
  const told = m.heard().filter((y) => y.id === 1);
  assert.deepEqual(told.map((y) => [y.state, y.wait]), [['dead', 3]]);
});

test('a dead player whose team has no lives left is out', () => {
  const m = match(...BOTH, join(3, 0), { type: 'start' });
  m.enter();
  m.fight();
  m.world.live.lives[0] = 0;
  Object.assign(soldier(m, 1), { chute: false, hp: 0 });
  run(m, 1);
  assert.equal(m.last(1).state, 'out');
});

test('pause stops everybody and goes on again', () => {
  const m = fighting();
  m.receive({ type: 'pause' });
  assert.deepEqual(m.heard().map((y) => y.state), ['paused', 'paused']);
  m.receive({ type: 'pause' });
  assert.equal(m.phase, 'fight');
});

test('the round ends when a team is gone; nothing moves or fires any more', () => {
  const m = fighting();
  m.world.live.lives[1] = 0;
  soldier(m, 2).hp = 0;
  m.receive({ type: 'move', id: 1, dir: 1 });
  run(m, 1);
  assert.equal(m.phase, 'ending');
  assert.deepEqual(m.heard().map((y) => y.state), ['over', 'over']);
  const { x } = soldier(m, 1);
  run(m, 1);
  assert.equal(soldier(m, 1).x, x);
  m.receive({ type: 'again' }); // too early: the winner is not on the screen yet
  assert.equal(m.phase, 'ending');
});

test('behind the winner the clock stands still', () => {
  const m = fighting();
  m.finish();
  const { time } = m.world.live;
  run(m, 5);
  assert.equal(m.world.live.time, time);
});

test('play again goes to another level each time', () => {
  const m = match(...BOTH);
  for (let i = 0; i < 40; i++) {
    const before = m.level;
    m.receive({ type: i ? 'again' : 'start' });
    assert.equal(m.phase, 'loading');
    assert.notEqual(m.level, before);
    m.finish();
  }
});

test('a team that empties while the level loads sends everybody back to the lobby', () => {
  const m = match(...BOTH, { type: 'start' }, { type: 'left', id: 2 });
  assert.equal(m.enter(), null);
  assert.equal(m.phase, 'lobby');
});

test('when the server goes, the party starts over in an empty lobby', () => {
  const m = fighting();
  m.reset();
  assert.deepEqual([m.phase, m.players.size, m.world], ['lobby', 0, null]);
});
