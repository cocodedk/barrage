// A party soldier's hands: his weapon, his aim, his trigger, and the lock that holds all three
// from a shot until it has ended.
import { weaponById, fireWeapon } from '../weapons.js';
import { MIN_POWER } from '../turns.js';
import { clamp } from '../math.js';

const DEFAULT_WEAPON = 'bazooka'; // never runs out
export const MIN_LOCK = 1; // s; a shotgun blast ends at once and could fire as fast as a thumb taps

// stock: uses left of the limited weapons; the other four are unlimited.
export const newHands = () => ({
  weapon: DEFAULT_WEAPON, stock: { airstrike: 0, dynamite: 0 }, power: 0, aiming: false, markerX: null, lockLeft: 0,
});

// Are his hands tied? They are under a parachute, and while anything his last shot put into the
// world is left.
export const locked = (world, u) =>
  u.chute || u.hands.lockLeft > 0 || world.projectiles.some((p) => p.by === u.id);

// Aim weapon `w` along a finished pull: { x } marks a spot for the airstrike, { a, p } is an angle
// and a power for the rest. Returns false, changing nothing, if `aim` is no such pull.
function takeAim(world, u, w, aim) {
  const { hands } = u;
  if (w.target) {
    if (!Number.isFinite(aim?.x)) return false;
    hands.markerX = clamp(aim.x, 0, 1) * world.terrain.w;
  } else {
    if (!Number.isFinite(aim?.a) || !Number.isFinite(aim.p)) return false;
    const across = Math.cos(aim.a);
    u.facing = across < 0 ? -1 : 1;
    u.aim = Math.atan2(Math.sin(aim.a), Math.abs(across));
    hands.power = clamp(aim.p, 0, 1);
  }
  hands.aiming = true;
  return true;
}

// One tick of `input`, which comes from a phone: whatever makes no sense is ignored. A pull is in
// progress for as long as `input.aim` is there, and `fire` shoots along that aim.
export function stepHands(world, u, input, dt) {
  const { hands } = u;
  hands.lockLeft = Math.max(0, hands.lockLeft - dt);
  Object.assign(hands, { aiming: false, power: 0, markerX: null });
  if (!u.alive || locked(world, u)) return;
  const w = weaponById(hands.stock[input.weapon] === 0 ? null : input.weapon) ?? weaponById(hands.weapon);
  hands.weapon = w.id;
  if (!takeAim(world, u, w, input.aim) || !input.fire) return;
  fireWeapon(world, u, w, Math.max(MIN_POWER, hands.power), { x: hands.markerX });
  hands.lockLeft = MIN_LOCK;
  if (w.id in hands.stock && --hands.stock[w.id] === 0) hands.weapon = DEFAULT_WEAPON;
}
