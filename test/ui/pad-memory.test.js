// What the phone remembers between visits, also where it may not remember anything.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeStorage, tab } from './party-rig.js';

test('the name and the token are there on the next visit', () => {
  const storage = fakeStorage();
  tab(storage).save({ name: 'Sara', token: 'secret' });
  const next = tab(storage);
  assert.deepEqual([next.name(), next.token()], ['Sara', 'secret']);
});

test('the soldier belongs to the tab that claimed him last', () => {
  const storage = fakeStorage();
  const [a, b] = [tab(storage), tab(storage)];
  a.claim();
  b.claim();
  assert.deepEqual([a.mine(), b.mine()], [false, true]);
});

test('blocked storage still remembers for as long as the page is open', () => {
  const blocked = () => { throw new Error('blocked'); };
  const memory = tab({ getItem: blocked, setItem: blocked });
  memory.save({ token: 'secret' });
  memory.claim();
  assert.deepEqual([memory.token(), memory.mine()], ['secret', true]);
});
