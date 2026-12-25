import { test } from 'node:test';
import assert from 'node:assert/strict';
import { party } from './helpers.js';

const { connect, openScreen, join } = party();

/** A screen with the game master and a second phone, both joined. */
async function duo() {
  const screen = await openScreen();
  const master = await join(screen, 'Ann', 0);
  const other = await join(screen, 'Bo', 1);
  return { screen, master, other };
}

const INPUTS = {
  move: { dir: -1 },
  jump: {},
  weapon: { weapon: 'grenade' },
  aim: { a: 1.2, p: 0.5 },
  aimEnd: {},
  fire: { x: 0.25 },
};
for (const [type, payload] of Object.entries(INPUTS)) {
  test(`${type} reaches the screen with the sender's id`, async () => {
    const { screen, other } = await duo();
    other.send(type, payload);
    assert.deepEqual(await screen.next(), { type, id: other.reply.id, ...payload });
  });
}

test('a phone cannot send as another phone', async () => {
  const { screen, master, other } = await duo();
  other.send('move', { dir: 1, id: master.reply.id, team: 0 });
  assert.deepEqual(await screen.next(), { type: 'move', id: other.reply.id, dir: 1 });
});

test('a phone cannot send as the screen', async () => {
  const { master, other, screen } = await duo();
  other.send('screen');
  other.send('you', { id: master.reply.id, hp: 0 });
  other.send('buzz', { pattern: [1] });
  other.send('jump'); // once this is through, the three above were handled
  await screen.next();
  screen.send('buzz', { pattern: [2] });
  assert.deepEqual(await master.next(), { type: 'buzz', pattern: [2] });
});

test('a socket that has not joined is not relayed', async () => {
  const { screen, other } = await duo();
  const stranger = await connect();
  stranger.send('jump');
  stranger.send('join', { name: '', team: 0 });
  await stranger.next(); // the jump has been handled
  other.send('aimEnd');
  assert.equal((await screen.next()).type, 'aimEnd');
});

for (const type of ['start', 'pause', 'again']) {
  test(`${type} from the game master reaches the screen`, async () => {
    const { screen, master } = await duo();
    master.send(type);
    assert.deepEqual(await screen.next(), { type, id: master.reply.id });
  });

  test(`${type} from another phone is dropped`, async () => {
    const { screen, other } = await duo();
    other.send(type);
    other.send('jump');
    assert.equal((await screen.next()).type, 'jump');
  });
}

test('you reaches only the phone it names', async () => {
  const { screen, master, other } = await duo();
  const you = { id: other.reply.id, hp: 40, weapon: 'bazooka', state: 'alive' };
  screen.send('you', you);
  screen.send('buzz', { pattern: [5] });
  assert.deepEqual(await other.next(), { type: 'you', ...you });
  assert.equal((await master.next()).type, 'buzz');
});

test('a buzz with ids reaches only those phones', async () => {
  const { screen, master, other } = await duo();
  screen.send('buzz', { ids: [other.reply.id], pattern: [30, 20, 30] });
  screen.send('buzz', { pattern: [1] });
  assert.deepEqual(await other.next(), { type: 'buzz', pattern: [30, 20, 30] });
  assert.deepEqual(await master.next(), { type: 'buzz', pattern: [1] });
});

test('a buzz without ids reaches every phone', async () => {
  const { screen, master, other } = await duo();
  screen.send('buzz', { pattern: [1] });
  for (const phone of [master, other]) assert.equal((await phone.next()).type, 'buzz');
});

test('a message over 1 KB is dropped', async () => {
  const { screen, other } = await duo();
  other.send('weapon', { weapon: 'x'.repeat(1024) });
  other.send('jump');
  assert.equal((await screen.next()).type, 'jump');
});

test('a frame far over the limit closes the socket before it is read in', async () => {
  const { other } = await duo();
  other.ws.send(Buffer.alloc(1024 * 1024));
  assert.equal(await other.closed(), 1009); // "message too big"
});

test('a broken WebSocket frame only closes its own socket', async () => {
  const { screen, master, other } = await duo();
  other.ws._socket.write(Buffer.from([0xff, 0xff])); // reserved bits set
  assert.deepEqual(await screen.next(), { type: 'left', id: other.reply.id });
  master.send('jump');
  assert.equal((await screen.next()).type, 'jump');
});

const BROKEN = ['not json', 'null', '7', '[]', '{}', '{"type":"toString"}', '{"type":{"toString":1,"valueOf":1}}'];
test('a broken message is dropped', async () => {
  const { screen, other } = await duo();
  for (const data of BROKEN) other.ws.send(data);
  other.send('jump');
  assert.equal((await screen.next()).type, 'jump');
});
