// A match on the big screen: the countdown, round after round, and what the phones hear at the end of each.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TICK } from '../../src/core/world.js';
import { BOTH, begin, end, fighting, join, match, run, soldier, soldiers } from './match-rig.js';

const wait = (m, seconds) => run(m, Math.round(seconds / TICK));

function counting() {
  const m = match(...BOTH, { type: 'start' });
  m.enter();
  m.countDown();
  return m;
}
// Behind the winner of the first round.
function between(winner = 0) {
  const m = fighting();
  end(m, winner);
  m.finish();
  return m;
}
// The next round, up to its winner's card.
function round(m, winner) {
  m.receive({ type: 'again' });
  begin(m);
  end(m, winner);
  m.finish();
}

test('nobody falls and no time passes before the countdown is over, then everybody falls at once', () => {
  const m = counting();
  const high = soldiers(m).map((u) => u.y);
  wait(m, 2.9);
  assert.deepEqual([m.phase, m.world.live.time, soldiers(m).map((u) => u.y)], ['countdown', 0, high]);
  wait(m, 0.2);
  assert.equal(m.phase, 'fight');
  assert.ok(soldiers(m).every((u, i) => u.y > high[i]));
});

test('the drops are news when they happen, not when the level is ready', () => {
  const m = counting();
  assert.deepEqual(m.world.events, []);
  wait(m, 3.1);
  assert.deepEqual(m.world.events.filter((e) => e.type === 'drop').map((e) => e.unit), [1, 2]);
});

test('a pause holds the countdown, which goes on where it was', () => {
  const m = counting();
  wait(m, 1);
  m.receive({ type: 'pause' });
  const { left } = m;
  wait(m, 5);
  assert.deepEqual([m.phase, m.left], ['paused', left]);
  m.receive({ type: 'pause' });
  assert.equal(m.phase, 'countdown');
});

test('a pause holds the lock, the waits and the tide', () => {
  const m = fighting();
  m.receive({ type: 'fire', id: 1, a: 1, p: 0.6 });
  soldier(m, 2).hp = 0;
  m.world.live.time = 130;
  run(m, 1);
  m.receive({ type: 'pause' });
  const now = () => [soldier(m, 1).hands.lockLeft, m.world.live.waiting[0].left, m.world.liquidY];
  const before = now();
  wait(m, 5);
  assert.deepEqual(now(), before);
});

test('the next round starts by itself after 6 s', () => {
  const m = between();
  wait(m, 5.9);
  assert.equal(m.phase, 'between');
  wait(m, 0.2);
  assert.deepEqual([m.phase, m.series.round], ['loading', 2]);
});

test('the game master can have the next round at once', () => {
  const m = between();
  m.receive({ type: 'again' });
  assert.deepEqual([m.phase, m.series.wins], ['loading', [1, 0]]);
});

test('the next round waits for a team without a player', () => {
  const m = between();
  m.receive({ type: 'left', id: 2 });
  wait(m, 10);
  assert.equal(m.phase, 'between');
  m.receive(join(2, 1, { back: true }));
  run(m, 1);
  assert.equal(m.phase, 'loading');
});

test('who joins between rounds falls with the others in the next one', () => {
  const m = between();
  m.receive(join(3, 1));
  assert.equal(m.last(3).state, 'between');
  m.receive({ type: 'again' });
  begin(m);
  assert.deepEqual(soldiers(m).map((u) => [u.id, u.alive]), [[1, true], [2, true], [3, true]]);
});

test('the score survives a team that empties while the next level loads', () => {
  const m = between();
  m.receive({ type: 'again' });
  m.receive({ type: 'left', id: 2 });
  m.enter();
  m.receive(join(2, 1, { back: true }));
  m.receive({ type: 'start' });
  assert.deepEqual([m.phase, m.series.round, m.series.wins], ['loading', 2, [1, 0]]);
});

test('who joins in the countdown is told his whole wait', () => {
  const m = counting();
  wait(m, 1);
  m.receive(join(3, 0));
  assert.equal(Math.round(m.last(3).wait), 5); // the rest of the countdown, and 3 s
  wait(m, 2.1);
  assert.equal(Math.round(m.you(m.players.get(3)).wait), 3);
});

test('the display of the next round shows the rounds won so far', () => {
  const m = between();
  m.receive({ type: 'again' });
  begin(m);
  assert.deepEqual(m.world.live.wins, [1, 0]);
});

test('when the server goes in the middle of a match, the next one starts at nothing', () => {
  const m = between();
  m.reset();
  assert.deepEqual([m.phase, m.series.wins], ['lobby', [0, 0]]);
});

test('two wins end the match', () => {
  const m = between(1);
  round(m, 0);
  assert.equal(m.phase, 'between');
  round(m, 1);
  assert.deepEqual([m.phase, m.series.wins, m.last(1).state], ['over', [1, 2], 'over']);
  wait(m, 10);
  assert.equal(m.phase, 'over');
});

test('play again is a new match with the same players, on another level than the last', () => {
  const m = between();
  round(m, 0);
  const { level } = m;
  m.receive({ type: 'again' });
  assert.deepEqual([m.phase, m.series.round, m.series.wins, m.players.size], ['loading', 1, [0, 0], 2]);
  assert.notEqual(m.level, level);
});

test('a phone hears its own numbers: of the round after a round, of the match after the match', () => {
  const m = fighting();
  assert.equal(m.you(m.players.get(1)).tally, undefined);
  soldier(m, 2).lastHitBy = 1;
  end(m, 0);
  m.finish();
  assert.deepEqual(m.last(1).tally, { kills: 1, deaths: 0 });
  m.receive({ type: 'again' });
  begin(m);
  soldier(m, 2).lastHitBy = 1;
  end(m, 0);
  m.finish();
  assert.deepEqual([1, 2].map((id) => m.you(m.players.get(id)).tally), [{ kills: 2, deaths: 0 }, { kills: 0, deaths: 2 }]);
});
