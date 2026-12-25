// What one phone wants: its messages in, stepLive's input for the next tick out. A phone is not trusted, so
// what makes no sense changes nothing. Pure.
import { weaponById } from '../../core/weapons.js';
import { clamp } from '../../core/math.js';

// aim: the pull in progress. shot: the aim of a shot that the next tick fires.
export const newHand = () => ({ dir: 0, jump: false, weapon: null, aim: null, shot: null });

function aimOf({ a, p, x }) {
  if (Number.isFinite(x)) return { x: clamp(x, 0, 1) };
  return Number.isFinite(a) && Number.isFinite(p) ? { a, p: clamp(p, 0, 1) } : null;
}

const TAKE = {
  move(hand, { dir }) { if (Number.isFinite(dir)) hand.dir = Math.sign(dir); },
  jump(hand) { hand.jump = true; },
  weapon(hand, { weapon }) { if (weaponById(weapon)) hand.weapon = weapon; },
  aim(hand, msg) { hand.aim = aimOf(msg) ?? hand.aim; },
  aimEnd(hand) { hand.aim = null; },
  fire(hand, msg) {
    const shot = aimOf(msg);
    if (shot) Object.assign(hand, { shot, aim: null });
  },
};

export function takeMessage(hand, msg) {
  if (Object.hasOwn(TAKE, msg.type)) TAKE[msg.type](hand, msg);
}

// The walk and the aim go on; a jump, a chosen weapon and a shot are for this tick only.
export function tickInput(hand) {
  const { dir, jump, weapon, aim, shot } = hand;
  Object.assign(hand, { jump: false, weapon: null, shot: null });
  return { dir, jump, weapon, aim: shot ?? aim, fire: !!shot };
}
