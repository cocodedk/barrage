// Dropping in: a soldier falls from the sky under a parachute that he can steer. Until he lands
// nothing hurts him and his hands are locked.
import { stepUnit, MAX_HP, WALK_SPEED } from '../units.js';
import { UNIT_HALF_W } from '../physics.js';
import { pick } from '../rng.js';

export const DROP_Y = -20; // the feet, just above the top of the world
export const FALL_SPEED = 250; // px/s, under any parachute

// A random column of dry ground, or any column at all once the liquid has taken everything. With a
// team it is on that team's half, the left for team 0, unless that half is all liquid.
export function dropColumn({ terrain, liquidY }, rng, team) {
  const columns = [];
  for (let x = UNIT_HALF_W; x <= terrain.w - UNIT_HALF_W; x++) columns.push(x);
  const dry = columns.filter((x) => terrain.surfaceY(x) < liquidY);
  const own = dry.filter((x) => (x < terrain.w / 2 ? 0 : 1) === team);
  return pick(rng, [own, dry, columns].find((c) => c.length));
}

export function dropIn(world, u, rng, team) {
  Object.assign(u, {
    x: dropColumn(world, rng, team), y: DROP_Y, vx: 0, vy: 0, peakY: DROP_Y, onGround: false,
    hp: MAX_HP, alive: true, chute: true, lastHitBy: null,
  });
  world.events.push({ type: 'drop', unit: u.id, x: u.x, y: u.y });
}

// One tick under the parachute: stepUnit's own flight at a steady speed, measured from here, so
// that a landing is never a fall.
export function stepDrop(world, u, dt, dir) {
  if (dir) u.facing = dir;
  Object.assign(u, { vx: dir * WALK_SPEED, vy: FALL_SPEED - world.gravity * dt, peakY: u.y });
  stepUnit(world, u, dt);
  u.chute = u.alive && !u.onGround;
}
