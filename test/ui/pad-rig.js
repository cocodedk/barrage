// A phone without a screen: createTouches with what it sends and feels kept in lists.
import { createTouches } from '../../src/ui/pad/touches.js';
import { FULL_PULL } from '../../src/ui/pad/slingshot.js';

const YOU = {
  id: 1, hp: 100, weapon: 'bazooka', stock: { airstrike: 1, dynamite: 1 }, locked: false,
  state: 'alive', wait: 0, color: '#4aa3ff', canStart: false,
};
export const LEFT_THUMB = 1;
export const RIGHT_THUMB = 2;
export const THIRD_FINGER = 3;
export const at = (x, y, across = 0.5) => ({ x, y, across });
export const START = at(300, 200);
export const PULLED = at(300, 200 + FULL_PULL); // straight down: aims straight up at full power

export function rig(you = {}) {
  const sent = [];
  const felt = [];
  const touches = createTouches((m) => sent.push(m), (name) => felt.push(name));
  touches.update({ ...YOU, ...you });
  return { sent, felt, touches, types: () => sent.map((m) => m.type), update: (y) => touches.update({ ...YOU, ...y }) };
}

export function pullBack(touches) {
  touches.grab(RIGHT_THUMB, START);
  touches.drag(RIGHT_THUMB, PULLED);
}
