// The phone's line to the server: joining, losing it, and coming back as the same soldier.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ANSWER_MS, RETRY_MS, createLink } from '../../src/ui/pad/link.js';
import { JOINED, YOU, fakeServer, fakeStorage, tab } from './party-rig.js';

function phone(t, storage = fakeStorage(), server = fakeServer()) {
  if (!phone.mocked.has(t)) t.mock.timers.enable({ apis: ['setTimeout'] });
  phone.mocked.add(t);
  const heard = [];
  const memory = tab(storage);
  const link = createLink({ dial: server.dial, memory, hear: (m) => heard.push(m.type) });
  link.connect();
  return { ...server, link, heard, memory, storage, wait: (ms) => t.mock.timers.tick(ms) };
}
phone.mocked = new WeakSet();

function joined(t, storage) {
  const p = phone(t, storage);
  p.line().open();
  p.link.join('Sara', 0);
  p.line().say(JOINED);
  return p;
}

test('tapping a team joins with the name and the team', (t) => {
  const p = phone(t);
  p.line().open();
  p.link.join('Sara', 1);
  assert.deepEqual(p.sent, [{ type: 'join', name: 'Sara', team: 1 }]);
});

test('a team tapped while the line is down joins when it is up', (t) => {
  const p = phone(t);
  p.line().open();
  p.line().close();
  p.link.join('Sara', 1);
  p.wait(RETRY_MS);
  p.line().open();
  assert.deepEqual(p.joins(), [{ type: 'join', name: 'Sara', team: 1 }]);
});

test('a dropped phone comes back with its token alone', (t) => {
  const p = joined(t);
  p.line().close();
  p.wait(RETRY_MS);
  p.line().open();
  assert.deepEqual(p.joins().at(-1), { type: 'join', token: JOINED.token });
});

test('a second tap on a team never makes a second soldier', (t) => {
  const p = joined(t);
  p.link.join('Sara', 1); // tapped again before the join screen went away
  p.line().close();
  p.wait(RETRY_MS);
  p.line().open();
  assert.deepEqual(p.joins().at(-1), { type: 'join', token: JOINED.token });
});

test('a dropped phone keeps trying until the server answers', (t) => {
  const p = joined(t);
  for (let i = 0; i < 3; i++) {
    p.line().close();
    p.wait(RETRY_MS);
  }
  assert.equal(p.lines.length, 4);
});

test('a phone that wakes does not trust its old line', (t) => {
  const p = joined(t);
  p.link.wake();
  p.line().open();
  assert.equal(p.lines.length, 2);
  assert.deepEqual(p.joins().at(-1), { type: 'join', token: JOINED.token });
});

test('a line that never answers is given up and dialled again', (t) => {
  const p = joined(t);
  p.link.wake();
  p.wait(ANSWER_MS);
  p.wait(RETRY_MS);
  assert.equal(p.lines.length, 3);
});

test('what an old line still says is not heard', (t) => {
  const p = joined(t);
  const old = p.line();
  p.link.wake();
  p.heard.length = 0;
  old.say(YOU);
  assert.deepEqual(p.heard, []);
});

test('a phone that comes back says where its thumb is now', (t) => {
  const p = joined(t);
  p.link.send({ type: 'move', dir: 1 });
  p.line().close();
  p.link.send({ type: 'move', dir: 0 }); // lifted while nobody listened
  p.wait(RETRY_MS);
  p.line().open();
  p.sent.length = 0;
  p.line().say(JOINED);
  assert.deepEqual(p.sent, [{ type: 'move', dir: 0 }, { type: 'aimEnd' }]);
});

test('without a party server the phone says so once and stops', (t) => {
  const p = phone(t);
  p.line().close();
  p.wait(RETRY_MS);
  assert.deepEqual([p.heard, p.lines.length], [['none'], 1]);
});

for (const type of ['refused', 'closed']) {
  test(`${type}: the old token is forgotten and the player picks a team again`, (t) => {
    const p = joined(t);
    p.line().say({ type });
    assert.equal(p.memory.token(), null);
    p.link.wake();
    p.line().open();
    assert.equal(p.heard.at(-1), 'open');
  });
}

test('of two tabs with one token the newest plays and the other stops', (t) => {
  const storage = fakeStorage();
  const first = joined(t, storage);
  const second = phone(t, storage);
  second.line().open();
  first.line().close(); // the server gave the seat to the second tab
  first.wait(RETRY_MS);
  assert.deepEqual([first.heard.at(-1), first.lines.length], ['elsewhere', 1]);
});

test('the tab that stopped takes the soldier back only when asked to', (t) => {
  const storage = fakeStorage();
  const first = joined(t, storage);
  const second = phone(t, storage);
  second.line().open();
  first.link.wake();
  assert.equal(first.lines.length, 1);
  first.link.connect();
  first.line().open();
  second.line().close();
  assert.equal(first.joins().at(-1).token, JOINED.token);
  assert.equal(second.heard.at(-1), 'elsewhere');
});

test('a tab that was about to dial again stops when another tab took the soldier meanwhile', (t) => {
  const storage = fakeStorage();
  const first = joined(t, storage);
  first.line().close();
  phone(t, storage).line().open();
  first.wait(RETRY_MS);
  assert.deepEqual([first.heard.at(-1), first.lines.length], ['elsewhere', 1]);
});

test('a lost line is said once, not again when it is dialled', (t) => {
  const p = joined(t);
  p.heard.length = 0;
  p.line().close();
  p.wait(RETRY_MS);
  assert.deepEqual(p.heard, ['lost']);
});
