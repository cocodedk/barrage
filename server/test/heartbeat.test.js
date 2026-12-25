import { test } from 'node:test';
import assert from 'node:assert/strict';
import { party } from './helpers.js';

const { connect, openScreen, join } = party({ heartbeatMs: 100 });
const SILENT = { autoPong: false }; // a phone out of Wi-Fi range: its socket never closes, it just stops answering

test('a phone that stops answering counts as dropped, one that answers stays', async () => {
  const screen = await openScreen();
  const silent = await join(screen, 'Ann', 0, undefined, SILENT);
  const other = await join(screen, 'Bo', 1);
  assert.deepEqual(await screen.next(), { type: 'left', id: silent.reply.id });
  assert.deepEqual(await other.next(), { type: 'master', master: true });
  other.send('jump');
  assert.deepEqual(await screen.next(), { type: 'jump', id: other.reply.id });
});

test('a screen that stops answering frees its place', async () => {
  const dead = await connect(SILENT);
  dead.send('screen');
  await dead.next();
  const phone = await join(dead);
  assert.deepEqual(await phone.next(), { type: 'closed' });
  await openScreen();
});
