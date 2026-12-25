// What two thumbs on the phone send, without a screen: plain pointer ids and points.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTouches } from '../../src/ui/pad/touches.js';
import { FULL_PULL } from '../../src/ui/pad/slingshot.js';

const YOU = {
  id: 1, hp: 100, weapon: 'bazooka', stock: { airstrike: 1, dynamite: 1 }, locked: false,
  state: 'alive', wait: 0, color: '#4aa3ff', canStart: false,
};
const LEFT_THUMB = 1;
const RIGHT_THUMB = 2;
const THIRD_FINGER = 3;
const at = (x, y, across = 0.5) => ({ x, y, across });
const START = at(300, 200);
const PULLED = at(300, 200 + FULL_PULL); // straight down: aims straight up at full power

function rig(you = {}) {
  const sent = [];
  const felt = [];
  const touches = createTouches((m) => sent.push(m), (name) => felt.push(name));
  touches.update({ ...YOU, ...you });
  return { sent, felt, touches, types: () => sent.map((m) => m.type), update: (y) => touches.update({ ...YOU, ...y }) };
}

function pullBack(touches) {
  touches.grab(RIGHT_THUMB, START);
  touches.drag(RIGHT_THUMB, PULLED);
}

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
  touches.letGo(RIGHT_THUMB);
  assert.deepEqual(types(), ['aim', 'aimEnd']);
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

test('swapping the slingshot for the airstrike in the middle of a pull drops the pull', () => {
  const { touches, types } = rig();
  pullBack(touches);
  touches.pick('airstrike');
  assert.deepEqual(types(), ['aim', 'aimEnd', 'weapon', 'aim']);
});

test('reaching full power is felt once per pull', () => {
  const { touches, felt } = rig();
  pullBack(touches);
  touches.drag(RIGHT_THUMB, at(PULLED.x, PULLED.y + 5));
  assert.deepEqual(felt, ['grab', 'full']);
});
