// What the phone shows for every message it hears, with a door (the join screen) and a pad that only take notes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as server from '../../server/constants.js';
import { NAME_MAX, REFUSAL, TEAM_NAMES } from '../../src/ui/pad/constants.js';
import { createSession } from '../../src/ui/pad/session.js';
import { JOINED, YOU, fakeServer, tab } from './party-rig.js';

function phone(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const net = fakeServer();
  const seen = { doors: [], pads: [], buzzes: [], tryouts: 0 };
  const session = createSession({
    dial: net.dial,
    memory: tab(),
    door: { show: (view, notice) => seen.doors.push([view, notice]), hide: () => seen.doors.push(['hidden']) },
    openPad: () => ({ update: (you) => seen.pads.push(you) }),
    vibrate: (pattern) => seen.buzzes.push(pattern),
    noServer: () => { seen.tryouts++; },
  });
  return { ...net, session, seen, door: () => seen.doors.at(-1), pad: () => seen.pads.at(-1) };
}

function seated(t, joined = {}) {
  const p = phone(t);
  p.line().open();
  p.session.join('Sara', 0);
  p.line().say({ ...JOINED, ...joined });
  p.line().say(YOU);
  return p;
}

test('the phone and the server agree on names, teams and refusals', () => {
  assert.equal(NAME_MAX, server.NAME_MAX);
  assert.equal(TEAM_NAMES.length, server.TEAMS.length);
  assert.deepEqual(REFUSAL, server.REFUSAL);
});

test('a phone without a seat sees the join screen', (t) => {
  const p = phone(t);
  p.line().open();
  assert.deepEqual(p.door(), ['join', '']);
});

test('once the big screen knows the soldier, the pad takes over', (t) => {
  const p = seated(t);
  assert.deepEqual(p.door(), ['hidden']);
  assert.equal(p.pad().state, 'lobby');
});

test('the game master is told when he joins and when it changes', (t) => {
  const p = seated(t, { master: true });
  assert.equal(p.pad().master, true);
  p.line().say({ type: 'master', master: false });
  assert.equal(p.pad().master, false);
});

test('a buzz from the big screen shakes the phone', (t) => {
  const p = seated(t);
  p.line().say({ type: 'buzz', pattern: [30, 40, 30] });
  assert.deepEqual(p.seen.buzzes, [[30, 40, 30]]);
});

test('a lost line takes the controls away', (t) => {
  const p = seated(t);
  p.line().close();
  assert.equal(p.pad().state, 'lost');
});

test('a full team is said by name', (t) => {
  const p = phone(t);
  p.line().open();
  p.session.join('Sara', 1);
  p.line().say({ type: 'refused', reason: REFUSAL.TEAM_FULL });
  const [view, notice] = p.door();
  assert.equal(view, 'join');
  assert.match(notice, /^Red /);
});

test('when the big screen closes, the phone goes back to the join screen and says why', (t) => {
  const p = seated(t);
  p.line().say({ type: 'closed' });
  const [view, notice] = p.door();
  assert.equal(view, 'join');
  assert.match(notice, /big screen/);
});

test('an old token that means nothing any more shows the join screen without a complaint', (t) => {
  const p = phone(t);
  p.line().open();
  p.line().say({ type: 'refused', reason: REFUSAL.BAD_NAME });
  assert.deepEqual(p.door(), ['join', '']);
});

test('without a party server the try-out starts', (t) => {
  const p = phone(t);
  p.line().close();
  assert.equal(p.seen.tryouts, 1);
});

test('a lost phone shows its soldier as he was as soon as he is won back', (t) => {
  const p = seated(t);
  p.session.wake();
  p.line().open();
  p.line().say(JOINED);
  assert.equal(p.pad().state, 'lobby');
});

test('a new try to join forgets why the last one failed', async (t) => {
  const p = phone(t);
  p.line().open();
  const refused = p.session.join('Sara', 1);
  p.line().say({ type: 'refused', reason: REFUSAL.TEAM_FULL });
  await refused;
  p.session.join('Sara', 0);
  assert.equal(p.session.look().notice, '');
});

test('a phone that is in the game has no complaint left from a line lost on the way', (t) => {
  const p = phone(t);
  p.line().open();
  p.session.join('Sara', 0);
  p.line().close();
  p.session.wake();
  p.line().open();
  p.line().say(JOINED);
  p.line().say(YOU);
  assert.equal(p.session.look().notice, '');
});

test('a phone that is out of the game has no soldier, no team and no Start button', (t) => {
  const p = seated(t, { master: true });
  p.line().say({ type: 'closed' });
  const { you, team, master } = p.session.look();
  assert.deepEqual([you, team, master], [null, null, false]);
});
