import { test } from 'node:test';
import assert from 'node:assert/strict';
import { party } from './helpers.js';

const { connect, openScreen, join, drop, url } = party();

/** Joins four phones to a team, the most it takes. */
async function fill(screen, team) {
  const phones = [];
  for (let i = 0; i < 4; i++) phones.push(await join(screen, `p${team}${i}`, team));
  return phones;
}

/** What the server answers to a join it does not accept. */
async function refusal(payload) {
  const phone = await connect();
  phone.send('join', payload);
  return phone.next();
}

test('a screen is told the join address', async () => {
  const screen = await connect();
  screen.send('screen');
  assert.deepEqual(await screen.next(), { type: 'ready', url: url() });
});

test('a second screen is refused', async () => {
  await openScreen();
  const second = await connect();
  second.send('screen');
  assert.deepEqual(await second.next(), { type: 'refused', reason: 'screen-taken' });
});

test('a phone is refused while there is no screen', async () => {
  assert.deepEqual(await refusal({ name: 'Ann', team: 0 }), { type: 'refused', reason: 'no-screen' });
});

test('a joining phone gets an id, a token, its team and the game master role', async () => {
  const phone = await join(await openScreen(), 'Ann', 1);
  const { id, token, ...rest } = phone.reply;
  assert.ok(Number.isInteger(id));
  assert.match(token, /^[0-9a-f-]{36}$/); // random, so no phone can guess another's
  assert.deepEqual(rest, { type: 'joined', team: 1, master: true });
});

test('the screen is told who joined, with the name trimmed', async () => {
  const phone = await join(await openScreen(), '  Ann ', 1);
  assert.deepEqual(phone.notice, { type: 'joined', id: phone.reply.id, name: 'Ann', team: 1, back: false });
});

for (const name of ['', '   ', 'thirteenchars', 7, undefined]) {
  test(`the name ${JSON.stringify(name)} is refused`, async () => {
    await openScreen();
    assert.deepEqual(await refusal({ name, team: 0 }), { type: 'refused', reason: 'bad-name' });
  });
}

for (const team of [2, '0', undefined]) {
  test(`the team ${JSON.stringify(team)} is refused`, async () => {
    await openScreen();
    assert.deepEqual(await refusal({ name: 'Ann', team }), { type: 'refused', reason: 'bad-team' });
  });
}

test('a ninth phone is refused, whichever team it picks', async () => {
  const screen = await openScreen();
  await fill(screen, 0);
  await fill(screen, 1);
  for (const team of [0, 1]) {
    assert.deepEqual(await refusal({ name: 'Ida', team }), { type: 'refused', reason: 'team-full' });
  }
});

test('a dropped phone is reported to the screen', async () => {
  const screen = await openScreen();
  await drop(screen, await join(screen));
});

test('the same token gets the same soldier back, in a full team too', async () => {
  const screen = await openScreen();
  const [first] = await fill(screen, 0);
  await drop(screen, first);
  const again = await join(screen, 'Other', 1, first.reply.token);
  assert.equal(again.reply.id, first.reply.id);
  assert.equal(again.reply.team, 0);
  assert.deepEqual(again.notice, { type: 'joined', id: first.reply.id, name: 'p00', team: 0, back: true });
});

test('a token takes its seat over from a socket that never closed', async () => {
  const screen = await openScreen();
  const old = await join(screen);
  const again = await join(screen, 'Ann', 0, old.reply.token);
  assert.equal(again.reply.id, old.reply.id);
  again.send('jump');
  assert.deepEqual(await screen.next(), { type: 'jump', id: old.reply.id }); // no 'left' before it
});

test('a socket that lost its seat to a token is closed', async () => {
  const screen = await openScreen();
  const old = await join(screen);
  const closed = old.closed();
  await join(screen, 'Ann', 0, old.reply.token);
  await closed;
});

test('a phone that joins twice keeps its one seat', async () => {
  const screen = await openScreen();
  const phone = await join(screen);
  phone.send('join', { name: 'Ann', team: 1 });
  phone.send('jump');
  assert.deepEqual(await screen.next(), { type: 'jump', id: phone.reply.id });
});

test('the screen cannot take a seat', async () => {
  const screen = await openScreen();
  screen.send('join', { name: 'Ann', team: 0 });
  const phone = await join(screen);
  assert.equal(phone.notice.id, phone.reply.id); // nothing reached the screen before it
});

test('a newcomer to a full team takes the seat of the phone that dropped first', async () => {
  const screen = await openScreen();
  const [, second, third] = await fill(screen, 0);
  await drop(screen, third);
  await drop(screen, second);
  const newcomer = await join(screen, 'Ida', 0);
  assert.equal(newcomer.gone, third.reply.id);
});

test('a given-up seat is not won back with its token', async () => {
  const screen = await openScreen();
  const [first] = await fill(screen, 0);
  await drop(screen, first);
  await join(screen, 'Ida', 0);
  assert.deepEqual(
    await refusal({ name: 'Ann', team: 0, token: first.reply.token }),
    { type: 'refused', reason: 'team-full' },
  );
});

test('the second phone is not the game master', async () => {
  const screen = await openScreen();
  await join(screen);
  assert.equal((await join(screen, 'Bo')).reply.master, false);
});

test('the next phone becomes game master when the first drops', async () => {
  const screen = await openScreen();
  const first = await join(screen);
  const second = await join(screen, 'Bo');
  await drop(screen, first);
  assert.deepEqual(await second.next(), { type: 'master', master: true });
});

test('the first phone takes the game master role back when it returns', async () => {
  const screen = await openScreen();
  const first = await join(screen);
  const second = await join(screen, 'Bo');
  await drop(screen, first);
  await second.next();
  const again = await join(screen, 'Ann', 0, first.reply.token);
  assert.equal(again.reply.master, true);
  assert.deepEqual(await second.next(), { type: 'master', master: false });
});

test('phones are told when the screen goes away', async () => {
  const screen = await openScreen();
  const phone = await join(screen);
  screen.ws.close();
  assert.deepEqual(await phone.next(), { type: 'closed' });
});

test('a phone joins the next screen afresh, on the same socket', async () => {
  const screen = await openScreen();
  const phone = await join(screen);
  screen.ws.close();
  await phone.next();
  const next = await openScreen();
  phone.send('join', { name: 'Ann', team: 0, token: phone.reply.token });
  const reply = await phone.next();
  assert.notEqual(reply.id, phone.reply.id);
  assert.equal((await next.next()).back, false);
});
