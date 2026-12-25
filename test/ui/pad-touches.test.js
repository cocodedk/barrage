// What two thumbs on the phone send, without a screen: plain pointer ids and points.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FULL_PULL } from '../../src/ui/pad/slingshot.js';
import { LEFT_THUMB, PULLED, RIGHT_THUMB, START, THIRD_FINGER, at, pullBack, rig } from './pad-rig.js';

test('letting go of a pull fires it with its final aim', () => {
  const { touches, sent } = rig();
  pullBack(touches);
  touches.letGo(RIGHT_THUMB);
  const aim = { a: Math.PI / 2, p: 1 };
  assert.deepEqual(sent, [{ type: 'aim', ...aim }, { type: 'fire', ...aim }]);
});

test('back to the middle and letting go cancels', () => {
  const { touches, types } = rig();
  pullBack(touches);
  touches.drag(RIGHT_THUMB, START);
  touches.letGo(RIGHT_THUMB);
  assert.deepEqual(types(), ['aim', 'aimEnd']);
});

test('a touch the browser takes away never fires', () => {
  const { touches, types } = rig();
  pullBack(touches);
  touches.lose(RIGHT_THUMB);
  assert.deepEqual(types(), ['aim', 'aimEnd']);
  assert.equal(touches.thumb, null); // so the next touch can pull
});

test('walking and the slingshot work at the same time', () => {
  const { touches, sent, types } = rig();
  touches.press(LEFT_THUMB, 'right');
  pullBack(touches);
  touches.press(LEFT_THUMB, 'jump');
  touches.letGo(RIGHT_THUMB);
  touches.lift(LEFT_THUMB);
  assert.deepEqual(types(), ['move', 'aim', 'jump', 'fire', 'move']);
  assert.deepEqual([sent[0].dir, sent[4].dir], [1, 0]);
});

test('a thumb that slides from one arrow to the other turns around', () => {
  const { touches, sent } = rig();
  touches.press(LEFT_THUMB, 'left');
  touches.press(LEFT_THUMB, 'left');
  touches.press(LEFT_THUMB, 'right');
  assert.deepEqual(sent, [{ type: 'move', dir: -1 }, { type: 'move', dir: 1 }]);
});

test('with a thumb on each arrow the newest one leads', () => {
  const { touches, sent } = rig();
  touches.press(LEFT_THUMB, 'left');
  touches.press(THIRD_FINGER, 'right');
  touches.lift(THIRD_FINGER);
  assert.deepEqual(sent.map((m) => m.dir), [-1, 1, -1]);
});

test('a thumb resting on jump jumps once', () => {
  const { touches, types } = rig();
  touches.press(LEFT_THUMB, 'jump');
  touches.press(LEFT_THUMB, 'jump');
  assert.deepEqual(types(), ['jump']);
});

test('a hit in the middle of a pull leaves the pull alone', () => {
  const { touches, sent, update } = rig();
  pullBack(touches);
  update({ hp: 40 });
  touches.letGo(RIGHT_THUMB);
  assert.deepEqual(sent.at(-1), { type: 'fire', a: Math.PI / 2, p: 1 });
});

test('a second finger on the slingshot changes nothing', () => {
  const { touches, types } = rig();
  touches.grab(RIGHT_THUMB, START);
  touches.grab(THIRD_FINGER, START);
  touches.drag(THIRD_FINGER, PULLED);
  touches.letGo(THIRD_FINGER);
  assert.deepEqual(types(), []);
});

test('while locked, aiming and changing weapon send nothing but walking and jumping do', () => {
  const { touches, types } = rig({ locked: true });
  pullBack(touches);
  touches.letGo(RIGHT_THUMB);
  touches.pick('grenade');
  touches.press(LEFT_THUMB, 'left');
  touches.press(THIRD_FINGER, 'jump');
  assert.deepEqual(types(), ['move', 'jump']);
});

test('a thumb already down when the lock opens starts aiming from where it is', () => {
  const { touches, sent, felt, update } = rig({ locked: true });
  pullBack(touches);
  update({});
  assert.deepEqual([sent, felt], [[], ['unlock']]);
  touches.drag(RIGHT_THUMB, at(PULLED.x - FULL_PULL, PULLED.y));
  assert.deepEqual(sent, [{ type: 'aim', a: 0, p: 1 }]);
});

test('dying in the middle of a pull cancels it', () => {
  const { touches, types, update } = rig();
  pullBack(touches);
  update({ state: 'dead', wait: 3 });
  touches.letGo(RIGHT_THUMB);
  assert.deepEqual(types(), ['aim', 'aimEnd']);
});

test('reaching full power is felt once per pull', () => {
  const { touches, felt } = rig();
  pullBack(touches);
  touches.drag(RIGHT_THUMB, at(PULLED.x, PULLED.y + 5));
  assert.deepEqual(felt, ['grab', 'full']);
});

test('a lock that ends while the soldier is dead is not felt', () => {
  const { felt, update } = rig({ locked: true });
  update({ state: 'dead', wait: 3 });
  assert.deepEqual(felt, []);
});
