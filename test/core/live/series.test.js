// The match around the rounds: wins, levels and awards.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../../../src/core/levels.js';
import { makeRng } from '../../../src/core/rng.js';
import { awards, bookRound, isDecided, newSeries, nextRound } from '../../../src/core/live/series.js';
import { newTally } from '../../../src/core/live/stats.js';

const player = (id, team) => ({ id, name: `P${id}`, team, color: '#000000' });

// A finished round of one against two; `tallies` by soldier id.
const finished = (winner, tallies = {}) => ({
  winner,
  teams: [{ units: [player(1, 0)] }, { units: [player(2, 1), player(3, 1)] }],
  live: { stats: new Map(Object.entries(tallies).map(([id, t]) => [Number(id), { ...newTally(), ...t }])) },
});
function series(...rounds) {
  const s = newSeries();
  for (const world of rounds) bookRound(s, world);
  return s;
}
const handed = (s) => awards(s).map((a) => [a.kind, a.value, a.winners.map((w) => w.name)]);

test('two wins decide the match', () => {
  const s = series(finished(0), finished(1));
  assert.equal(isDecided(s), false);
  bookRound(s, finished(1));
  assert.deepEqual([s.wins, isDecided(s)], [[1, 2], true]);
});

test('a drawn round does not count and is played again under its number', () => {
  const s = newSeries();
  const rounds = [0, 'draw', 1].map((winner) => {
    nextRound(s, LEVELS, null, makeRng(1));
    bookRound(s, finished(winner));
    return s.round;
  });
  assert.deepEqual([s.wins, rounds], [[1, 1], [1, 2, 2]]);
});

test('no level comes twice in a match, nor the one before it', () => {
  const s = newSeries();
  const last = LEVELS[4];
  for (let i = 1; i < LEVELS.length; i++) nextRound(s, LEVELS, last, makeRng(i));
  assert.equal(new Set([...s.levels, last]).size, LEVELS.length);
});

test('awards add up the kills and the lost health of all rounds and keep the longest shot', () => {
  const s = series(
    finished(0, { 1: { kills: 2, longest: 30, self: 10 }, 2: { kills: 3 } }),
    finished(0, { 1: { kills: 2, longest: 12, self: 25 } }),
  );
  assert.deepEqual(handed(s), [['kills', 4, ['P1']], ['longest', 30, ['P1']], ['self', 35, ['P1']]]);
});

test('equals share an award, across the teams too', () => {
  const s = series(finished(0, { 1: { kills: 2 }, 2: { kills: 1 }, 3: { kills: 2 } }));
  assert.deepEqual(handed(s), [['kills', 2, ['P1', 'P3']]]);
});

test('an award nobody earned is left out', () => {
  assert.deepEqual(handed(series(finished('draw', { 1: { self: 40, deaths: 1 } }))), [['self', 40, ['P1']]]);
});

test('who is gone after a round can still win an award', () => {
  const later = finished(0);
  later.teams[1].units.pop();
  assert.deepEqual(handed(series(finished(0, { 3: { kills: 1 } }), later)), [['kills', 1, ['P3']]]);
});
