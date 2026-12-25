// The party on the big screen without its pictures: the server's messages in, a round and the phones' "you" out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TICK } from '../../src/core/world.js';
import { MAX_HP } from '../../src/core/units.js';
import { makeRng } from '../../src/core/rng.js';
import { soldierColor } from '../../src/ui/party-look.js';
import { createMatch } from '../../src/ui/party/match.js';

const join = (id, team, more) => ({ type: 'joined', id, name: `P${id}`, team, back: false, ...more });

// A match that has heard `messages`; m.sent holds what went out since the last m.heard().
function match(...messages) {
  const sent = [];
  const m = createMatch((msg) => sent.push(msg), makeRng(3));
  m.heard = () => sent.splice(0);
  m.last = (id) => m.heard().filter((msg) => msg.id === id).at(-1);
  messages.forEach(m.receive);
  return m;
}
const BOTH = [join(1, 0), join(2, 1)];

// Two players in a round, both standing.
function fighting() {
  const m = match(...BOTH, { type: 'start' });
  m.enter();
  m.fight();
  for (const u of soldiers(m)) Object.assign(u, { chute: false, x: u.id * 600, y: 300 });
  m.tick(TICK);
  m.heard();
  return m;
}
const soldiers = (m) => m.world.teams.flatMap((t) => t.units);
const soldier = (m, id) => soldiers(m).find((u) => u.id === id);
const run = (m, ticks) => { for (let i = 0; i < ticks; i++) m.tick(TICK); };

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

test('team mates get different shades, and a seat given up passes its shade on', () => {
  const m = match(join(1, 0), join(2, 0), { type: 'gone', id: 1 }, join(3, 0));
  assert.deepEqual([...m.players.values()].map((p) => p.color), [soldierColor(0, 1), soldierColor(0, 0)]);
});

test('"you" is sent only when something changed', () => {
  const m = fighting();
  run(m, 5);
  assert.deepEqual(m.heard(), []);
  soldier(m, 2).hp = 40;
  run(m, 2);
  assert.deepEqual(m.heard().map((y) => [y.id, y.hp]), [[2, 40]]);
});

test('a shot locks its player, and only him', () => {
  const m = fighting();
  m.receive({ type: 'fire', id: 1, a: 1, p: 0.6 });
  run(m, 2);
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

test('a phone that leaves stops walking, and its soldier stays', () => {
  const m = fighting();
  m.receive({ type: 'move', id: 1, dir: 1 });
  m.receive({ type: 'left', id: 1 });
  const { x } = soldier(m, 1);
  run(m, 5);
  assert.equal(soldier(m, 1).x, x);
});

test('a phone that comes back gets the same soldier and hears about him at once', () => {
  const m = fighting();
  m.receive({ type: 'left', id: 1 });
  m.receive(join(1, 0, { back: true }));
  assert.equal(soldiers(m).length, 2);
  run(m, 1);
  assert.equal(m.last(1).state, 'alive');
});

test('who joins during a round drops in', () => {
  const m = fighting();
  m.receive(join(3, 1));
  run(m, 1);
  assert.equal(m.last(3).state, 'dead');
  run(m, 181);
  assert.equal(m.last(3).state, 'alive');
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
  assert.deepEqual(m.heard().map((y) => [y.state, y.canStart]), [['over', false], ['over', false]]);
  const { x } = soldier(m, 1);
  run(m, 1);
  assert.equal(soldier(m, 1).x, x);
  m.receive({ type: 'again' }); // too early: the winner is not on the screen yet
  assert.equal(m.phase, 'ending');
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

test('when the server goes, the party starts over in an empty lobby', () => {
  const m = fighting();
  m.reset();
  assert.deepEqual([m.phase, m.players.size, m.world], ['lobby', 0, null]);
});
