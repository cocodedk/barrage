// How each weapon is fired from the phone, and changing it under a thumb.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEAD_ZONE, FULL_PULL } from '../../src/ui/pad/slingshot.js';
import { RIGHT_THUMB, START, at, pullBack, rig } from './pad-rig.js';

test('the shotgun always fires at full power', () => {
  const { touches, sent } = rig({ weapon: 'shotgun' });
  touches.grab(RIGHT_THUMB, START);
  touches.drag(RIGHT_THUMB, at(START.x - FULL_PULL / 2, START.y));
  assert.deepEqual(sent, [{ type: 'aim', a: 0, p: 1 }]);
});

test('dynamite is planted by a tap', () => {
  const { touches, types } = rig({ weapon: 'dynamite' });
  touches.grab(RIGHT_THUMB, START);
  touches.letGo(RIGHT_THUMB);
  assert.deepEqual(types(), ['fire']);
});

test('dynamite keeps the aim of the last pull', () => {
  const { touches, sent, update } = rig();
  pullBack(touches);
  touches.letGo(RIGHT_THUMB);
  update({ weapon: 'dynamite' });
  touches.grab(RIGHT_THUMB, START);
  touches.letGo(RIGHT_THUMB);
  assert.deepEqual(sent.at(-1), { type: 'fire', a: Math.PI / 2, p: 1 });
});

test('a tap while locked plants nothing', () => {
  const { touches, types } = rig({ weapon: 'dynamite', locked: true });
  touches.grab(RIGHT_THUMB, START);
  touches.letGo(RIGHT_THUMB);
  assert.deepEqual(types(), []);
});

test('a thumb that was already down when dynamite became ready does not plant it', () => {
  const { touches, types, update } = rig({ weapon: 'dynamite', locked: true });
  touches.grab(RIGHT_THUMB, START);
  update({ weapon: 'dynamite' });
  touches.letGo(RIGHT_THUMB);
  assert.deepEqual(types(), []);
});

test('picking dynamite with a thumb down does not plant it', () => {
  const { touches, types } = rig();
  touches.grab(RIGHT_THUMB, START);
  touches.pick('dynamite');
  touches.letGo(RIGHT_THUMB);
  assert.deepEqual(types(), ['weapon']);
});

test('the airstrike follows the thumb across the world and strikes where it lets go', () => {
  const { touches, sent } = rig({ weapon: 'airstrike' });
  touches.grab(RIGHT_THUMB, at(100, 200, 0.2));
  touches.drag(RIGHT_THUMB, at(400, 200, 0.8));
  touches.letGo(RIGHT_THUMB);
  assert.deepEqual(sent, [{ type: 'aim', x: 0.2 }, { type: 'aim', x: 0.8 }, { type: 'fire', x: 0.8 }]);
});

test('picking a weapon is sent once and shows at once', () => {
  const { touches, sent } = rig();
  touches.pick('grenade');
  touches.pick('grenade');
  assert.deepEqual(sent, [{ type: 'weapon', weapon: 'grenade' }]);
  assert.equal(touches.weapon, 'grenade');
});

test('swapping the shotgun for the bazooka in the middle of a pull gives it the power of the pull', () => {
  const { touches, sent } = rig({ weapon: 'shotgun' });
  touches.grab(RIGHT_THUMB, START);
  touches.drag(RIGHT_THUMB, at(START.x - (DEAD_ZONE + FULL_PULL) / 2, START.y));
  touches.pick('bazooka');
  touches.letGo(RIGHT_THUMB);
  assert.deepEqual(sent.at(-1), { type: 'fire', a: 0, p: 0.5 });
});

test('swapping the slingshot for the airstrike in the middle of a pull drops the pull', () => {
  const { touches, types } = rig();
  pullBack(touches);
  touches.pick('airstrike');
  assert.deepEqual(types(), ['aim', 'aimEnd', 'weapon', 'aim']);
});
