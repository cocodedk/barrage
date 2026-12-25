// What the big screen says: the lobby's next step, and the answers of its WebMCP tools.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../../src/core/rng.js';
import { createMatch } from '../../src/ui/party/match.js';
import { begin, end, soldier } from './match-rig.js';
import { nextStep } from '../../src/ui/party/lobby.js';
import { AWARD_TEXT } from '../../src/ui/party/podium.js';
import { partyTools } from '../../src/ui/party/tools.js';

const ADDRESS = 'the-address';

function lobby(...teams) {
  const m = createMatch(() => {}, makeRng(1));
  teams.forEach((team, i) => m.receive({ type: 'joined', id: i + 1, name: `P${i + 1}`, team }));
  return m;
}
const ask = (m, name) => partyTools(m, () => m.phase, () => ADDRESS).find((t) => t.name === name).execute();

test('the lobby says who has to do what', () => {
  assert.equal(nextStep(lobby(), 'Start'), 'Waiting for the first player');
  assert.equal(nextStep(lobby(1), 'Start'), 'Blue needs a player');
  assert.equal(nextStep(lobby(1, 0), 'Start'), 'P1, tap Start on your phone');
});

test('get_state in the lobby has the players and no round', async () => {
  const s = await ask(lobby(0), 'get_state');
  assert.deepEqual([s.showing, s.address, s.canStart, s.gameMaster], ['lobby', ADDRESS, false, 'P1']);
  assert.deepEqual([s.level, s.lives, s.seconds, s.wind, s.winner], [null, null, null, null, null]);
  assert.deepEqual(s.players, [
    { name: 'P1', team: 'Blue', connected: true, state: 'lobby', hp: 100, weapon: 'bazooka', locked: false },
  ]);
});

test('get_state in a round has its level, lives and winner', async () => {
  const m = lobby(0, 1);
  m.receive({ type: 'start' });
  const { level } = m.enter();
  const s = await ask(m, 'get_state');
  assert.deepEqual([s.level, s.lives, s.winner], [level.name, { Blue: 2, Red: 2 }, null]);
  m.world.winner = 1;
  assert.equal((await ask(m, 'get_state')).winner, 'Red');
  m.world.winner = 'draw';
  assert.equal((await ask(m, 'get_state')).winner, 'draw');
});

test('get_state follows the match: the round, the rounds won, and the awards at its end', async () => {
  const m = lobby(0, 1);
  const kept = async () => {
    const { round, wins, awards } = await ask(m, 'get_state');
    return [round, wins, awards];
  };
  assert.deepEqual(await kept(), [null, { Blue: 0, Red: 0 }, null]);
  for (const type of ['start', 'again']) {
    m.receive({ type });
    begin(m);
    soldier(m, 1).lastHitBy = 2;
    end(m, 1);
    m.finish();
    if (type === 'start') assert.deepEqual(await kept(), [1, { Blue: 0, Red: 1 }, null]);
  }
  assert.deepEqual(await kept(), [2, { Blue: 0, Red: 2 }, [
    { title: 'Most kills', players: ['P2'], reason: '2 enemies blown up. Better stay friends.' },
  ]]);
});

test('an award counts one of a thing in the singular', () => {
  assert.match(AWARD_TEXT.kills.reason(1), /^1 enemy /);
  assert.match(AWARD_TEXT.longest.reason(1), / 1 soldier /);
});

test('get_state in a fight also knows a player who was away when it began', async () => {
  const m = lobby(0, 1, 1);
  m.receive({ type: 'left', id: 3 });
  m.receive({ type: 'start' });
  begin(m);
  const { players } = await ask(m, 'get_state');
  assert.deepEqual([players[2].connected, players[2].state], [false, 'out']);
});

test('describe says what is showing and how to join', async () => {
  const d = await ask(lobby(), 'describe');
  assert.equal(d.showing, 'lobby');
  assert.match(d.about, /QR code/);
  assert.match(d.join, /the-address/);
});
