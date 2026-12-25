// How often the phone tells the big screen where it aims.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AIM_GAP_MS, paceAims } from '../../src/ui/pad/pace.js';

function paced(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const sent = [];
  return { sent, send: paceAims((m) => sent.push(m)), wait: (ms) => t.mock.timers.tick(ms) };
}
const aim = (p) => ({ type: 'aim', a: 1, p });

test('a thumb that moves all the time sends at most 30 aims a second', (t) => {
  const { sent, send, wait } = paced(t);
  for (let ms = 0; ms < 1000; ms += 4) {
    send(aim(ms / 1000));
    wait(4);
  }
  assert.ok(sent.length > 20 && sent.length <= 30, `${sent.length} aims`);
});

test('the last aim always arrives', (t) => {
  const { sent, send, wait } = paced(t);
  for (const p of [0.1, 0.2, 0.3]) send(aim(p));
  wait(AIM_GAP_MS);
  assert.deepEqual(sent, [aim(0.1), aim(0.3)]);
});

test('no aim comes after the shot it belonged to', (t) => {
  const { sent, send, wait } = paced(t);
  const fire = { type: 'fire', a: 1, p: 0.2 };
  for (const m of [aim(0.1), aim(0.2), fire]) send(m);
  wait(AIM_GAP_MS);
  assert.deepEqual(sent, [aim(0.1), fire]);
});

test('no aim comes after the pull was cancelled', (t) => {
  const { sent, send, wait } = paced(t);
  for (const m of [aim(0.1), aim(0.2), { type: 'aimEnd' }]) send(m);
  wait(AIM_GAP_MS);
  assert.deepEqual(sent.map((m) => m.type), ['aim', 'aimEnd']);
});

test('walking and jumping never wait for an aim', (t) => {
  const { sent, send } = paced(t);
  for (const m of [aim(0.1), aim(0.2), { type: 'jump' }]) send(m);
  assert.deepEqual(sent.at(-1), { type: 'jump' });
});
