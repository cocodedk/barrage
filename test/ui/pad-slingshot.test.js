// The slingshot's geometry: touch points in, { a, p } out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEAD_ZONE, FULL_PULL, pullAim, pullFor, strikeX } from '../../src/ui/pad/slingshot.js';

const from = { x: 300, y: 200 };
const pull = (dx, dy) => pullAim(from, { x: from.x + dx, y: from.y + dy });
const near = (got, want) => assert.ok(Math.abs(got - want) < 1e-9, `${got} is not ${want}`);

test('the aim is the opposite of the pull, all the way round', () => {
  near(pull(0, 80).a, Math.PI / 2); // down aims up
  near(pull(-80, 0).a, 0); // left aims right
  near(Math.abs(pull(80, 0).a), Math.PI); // right aims left
  near(pull(0, -80).a, -Math.PI / 2); // up aims down
  near(pull(-50, 50).a, Math.PI / 4);
});

test('the length of the pull is the power', () => {
  near(pull(0, (DEAD_ZONE + FULL_PULL) / 2).p, 0.5);
});

test('a pull past the full length stays at full power', () => {
  assert.equal(pull(0, FULL_PULL).p, 1);
  assert.equal(pull(-900, 0).p, 1);
});

test('inside the dead zone there is no aim', () => {
  assert.equal(pull(0, 0), null);
  assert.equal(pull(0, DEAD_ZONE - 1), null);
});

test('the airstrike strip spans the whole world and stops at its ends', () => {
  assert.equal(strikeX(-10, 500), 0);
  near(strikeX(250, 500), 0.5);
  assert.equal(strikeX(510, 500), 1);
});

test('pullFor is the pull that gives an aim', () => {
  for (const aim of [{ a: Math.PI / 3, p: 1 }, { a: -2, p: 0.5 }, { a: 0, p: 0 }]) {
    const got = pullAim(from, pullFor(from, aim));
    assert.ok(Math.abs(got.a - aim.a) < 1e-6 && Math.abs(got.p - aim.p) < 1e-6, JSON.stringify(got));
  }
});
