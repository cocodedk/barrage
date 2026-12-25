// The phone's WebMCP tools: the same messages as thumbs send, and an answer to every kind of nonsense.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { padTools } from '../../src/ui/pad/tools.js';
import { offerTools } from '../../src/ui/webmcp.js';
import { RIGHT_THUMB, START, rig } from './pad-rig.js';
import { YOU } from './party-rig.js';

// A phone in the middle of a fight, unless `view` or a change to the soldier says otherwise.
function agent({ view = 'playing', master = false, ...change } = {}) {
  const you = { ...YOU, state: 'alive', stock: { airstrike: 1, dynamite: 0 }, ...change };
  const { touches, sent, types } = rig(you);
  const pad = {
    press: touches.press, lift: touches.lift, pick: touches.pick,
    weapon: () => touches.weapon, fire: (aim) => touches.shoot(START, aim),
  };
  const phone = { view, notice: '', name: 'Sara', team: 0, master, you: view === 'join' ? null : you };
  const joins = [];
  const door = {
    async join(...who) {
      joins.push(who);
      Object.assign(phone, { view: 'playing', you });
    },
  };
  const tools = padTools({ session: { look: () => phone, send: (m) => sent.push(m) }, door, pad: () => pad });
  const call = (name, input) => tools.find((t) => t.name === name).execute(input, {});
  return { call, sent, types, touches, joins, tools };
}

async function refusesAll(call, name, inputs) {
  for (const input of inputs) assert.equal((await call(name, input)).ok, false, JSON.stringify(input));
}

test('describe tells the soldier, his weapons and the lock', async () => {
  const { soldier, team } = await agent({ locked: true }).call('describe');
  assert.equal(team, 'blue');
  assert.deepEqual([soldier.hp, soldier.locked, soldier.weapons.at(-1)], [100, true, 'airstrike']);
});

test('describe tells his own numbers once a round has ended', async () => {
  const tally = { kills: 3, deaths: 1 };
  assert.deepEqual((await agent({ state: 'between', tally }).call('describe')).soldier.own_numbers, tally);
  assert.equal((await agent().call('describe')).soldier.own_numbers, null);
});

test('join goes through the join screen and answers with what came of it', async () => {
  const { call, joins } = agent({ view: 'join' });
  const answer = await call('join', { name: 'Sara', team: 'red' });
  assert.deepEqual(joins, [['Sara', 1]]);
  assert.deepEqual([answer.ok, answer.view], [true, 'playing']);
});

test('join refuses a bad name and a bad team', async () => {
  const { call, joins } = agent({ view: 'join' });
  await refusesAll(call, 'join', [
    null, [], { team: 'red' }, { name: '  ', team: 'red' }, { name: 'x'.repeat(13), team: 'red' }, { name: 'Sara', team: 1 },
  ]);
  assert.deepEqual(joins, []);
});

test('join refuses a second soldier', async () => {
  const { call, joins } = agent();
  await refusesAll(call, 'join', [{ name: 'Sara', team: 'red' }]);
  assert.deepEqual(joins, []);
});

test('move walks, jumps on the way and stops', async () => {
  const { call, sent } = agent({ locked: true }); // a lock never holds his legs
  await call('move', { walk: 'left', jump: true, seconds: 0.01 });
  assert.deepEqual(sent, [{ type: 'move', dir: -1 }, { type: 'jump' }, { type: 'move', dir: 0 }]);
});

test('move refuses what makes no sense', async () => {
  const { call, sent } = agent();
  await refusesAll(call, 'move', [
    {}, { walk: 'up' }, { walk: 'left', seconds: 99 }, { walk: 'left', seconds: '1' }, { jump: 'yes' },
  ]);
  assert.deepEqual(sent, []);
});

test('choose_weapon takes only what the soldier holds', async () => {
  const { call, sent } = agent();
  await refusesAll(call, 'choose_weapon', [{}, { weapon: 'dynamite' }]);
  assert.equal((await call('choose_weapon', { weapon: 'airstrike' })).ok, true);
  assert.deepEqual(sent, [{ type: 'weapon', weapon: 'airstrike' }]);
});

test('fire shoots at the angle and power it was given', async () => {
  const { call, sent } = agent();
  await call('fire', { angle: 90, power: 0.5 });
  const { type, a, p } = sent.at(-1);
  assert.equal(type, 'fire');
  assert.ok(Math.abs(a - Math.PI / 2) < 1e-6 && Math.abs(p - 0.5) < 1e-6);
});

test('fire strikes where the airstrike was marked', async () => {
  const { call, sent } = agent({ weapon: 'airstrike' });
  await call('fire', { x: 0.7 });
  assert.deepEqual(sent.at(-1), { type: 'fire', x: 0.7 });
});

test('fire plants dynamite without an aim', async () => {
  const { call, types } = agent({ weapon: 'dynamite', stock: { airstrike: 0, dynamite: 1 } });
  await call('fire', {});
  assert.deepEqual(types(), ['fire']);
});

test('fire refuses an aim that is missing or out of range', async () => {
  const gun = agent();
  await refusesAll(gun.call, 'fire', [{}, { angle: '90' }, { angle: 90, power: 2 }]);
  const strike = agent({ weapon: 'airstrike' });
  await refusesAll(strike.call, 'fire', [{}, { x: -1 }]);
  assert.deepEqual([...gun.sent, ...strike.sent], []);
});

test('no shot and no new weapon while locked, dead or outside a game', async () => {
  for (const state of [{ locked: true }, { state: 'dead' }, { view: 'join' }]) {
    const { call, sent } = agent(state);
    await refusesAll(call, 'fire', [{ angle: 45 }]);
    await refusesAll(call, 'choose_weapon', [{ weapon: 'grenade' }]);
    assert.deepEqual(sent, []);
  }
});

test('fire leaves a real thumb alone', async () => {
  const { call, touches, sent } = agent();
  touches.grab(RIGHT_THUMB, START);
  await refusesAll(call, 'fire', [{ angle: 45 }]);
  assert.deepEqual([touches.thumb.id, sent], [RIGHT_THUMB, []]);
});

test('run_game presses the button the game master has', async () => {
  const lobby = agent({ master: true, state: 'lobby', canStart: true });
  assert.equal((await lobby.call('run_game', { button: 'Start' })).ok, true);
  assert.deepEqual(lobby.sent, [{ type: 'start' }]);
  const fight = agent({ master: true });
  await fight.call('run_game', { button: 'Pause' });
  assert.deepEqual(fight.sent, [{ type: 'pause' }]);
});

test('run_game refuses who is not game master, a button that is not there, and a team without players', async () => {
  const cases = [
    [{ state: 'lobby', canStart: true }, 'Start'],
    [{ view: 'join', master: true }, 'Start'],
    [{ view: 'lost', master: true, state: 'lobby', canStart: true }, 'Start'],
    [{ master: true }, 'Start'],
    [{ master: true, state: 'paused' }, 'Pause'],
    [{ master: true, state: 'lobby', canStart: false }, 'Start'],
    [{ master: true }, undefined],
  ];
  for (const [phone, button] of cases) {
    const { call, sent } = agent(phone);
    await refusesAll(call, 'run_game', [{ button }]);
    assert.deepEqual(sent, []);
  }
});

test('only describe claims to change nothing', () => {
  const readers = agent().tools.filter((t) => t.annotations?.readOnlyHint).map((t) => t.name);
  assert.deepEqual(readers, ['describe']);
});

test('a browser without WebMCP is left alone', async (t) => {
  globalThis.document = {};
  t.after(() => delete globalThis.document);
  await assert.doesNotReject(offerTools(agent().tools));
});

test('one refused tool does not take the others with it', async (t) => {
  const names = [];
  async function registerTool({ name }) {
    if (name === 'join') throw new Error('taken');
    names.push(name);
  }
  globalThis.document = { modelContext: { registerTool } };
  t.after(() => delete globalThis.document);
  await offerTools(agent().tools);
  assert.deepEqual(names, ['describe', 'move', 'choose_weapon', 'fire', 'run_game']);
});
